import { catalogDocument, realCatalog } from '../../testing/catalog-fixture';
import { CLASS_CODES, type ClassCode } from '../api/contract';
import { MAX_HEARTS } from '../api/contract-limits';
import { CLASS_SELECT_TEXT } from '../i18n/strings.vi';
import { classCardView, steppedClass } from './class-card-view';
const { classes, bags, items, rules } = catalogDocument;
const BAG_PASSIVE: Readonly<Record<ClassCode, string>> = {
  CHAOS: 'Bị động: +10% tốc độ món trong Túi; Đầu trận: nhận 1 HASTE',
  RICH: 'Đầu lượt Shop (nếu Túi chứa ≥ 2 món): +1 vàng; Đầu trận: nhận 6 BLOCK',
  EMO: 'Mỗi 4.0 giây: gây 1 POISON cho địch, hồi 2 HP',
  TECH: 'Đầu trận: nhận 2 EMPOWER; Bị động: +30% hiệu ứng ★ cho món trong Túi',
};
describe('classCardView', () => {
  it('covers the 4 classes of classes.json', () => {
    expect(classes.map(({ code }) => code)).toEqual([...CLASS_CODES]);
  });
  for (const classCode of CLASS_CODES) {
    it(`reads ${classCode} from classes.json, bags.json, items.json and rules.json`, () => {
      const heroClass = classes.find(({ code }) => code === classCode);
      if (heroClass === undefined) throw new Error(`classes.json has no ${classCode}`);
      const bag = bags.find(({ code }) => code === heroClass.starterBag);
      if (bag === undefined) throw new Error(`bags.json has no ${heroClass.starterBag}`);
      const { interest, roundGold } = rules.economy;
      const classCap: Partial<Record<string, number>> = interest.classCap;
      expect(classCardView(realCatalog, classCode)).toEqual({
        code: classCode,
        name: heroClass.name.vi,
        bag: { code: bag.code, name: bag.name.vi },
        bagPassive: BAG_PASSIVE[classCode],
        starters: heroClass.starterItems.map((starter) => ({
          code: starter,
          name: items.find(({ code }) => code === starter)?.name.vi,
        })),
        hp: rules.heroHp.base,
        hearts: MAX_HEARTS,
        roundOneGold: roundGold.base + Math.min(1, roundGold.roundCap),
        interestCap: classCap[classCode] ?? interest.cap,
      });
    });
  }
  it('omits interest cap from goldNote when interestCap is 0 and shows it for RICH', () => {
    expect(CLASS_SELECT_TEXT.goldNote(7, 0)).toBe('7g đầu trận');
    expect(CLASS_SELECT_TEXT.goldNote(7, 3)).toBe('7g đầu trận · Lãi tối đa 3g');
  });

  it('throws for a class the catalog does not hold', () => {
    const noClass = { ...realCatalog, classes: new Map() };
    expect(() => classCardView(noClass, 'EMO')).toThrow('the catalog has no class EMO');
  });
});
describe('steppedClass', () => {
  it('steps forward through the 4 classes in banner order and wraps', () => {
    expect(CLASS_CODES.map((code) => steppedClass(code, 1))).toEqual([
      'RICH',
      'EMO',
      'TECH',
      'CHAOS',
    ]);
  });
  it('steps back and wraps', () => {
    expect(CLASS_CODES.map((code) => steppedClass(code, -1))).toEqual([
      'TECH',
      'CHAOS',
      'RICH',
      'EMO',
    ]);
  });
});
