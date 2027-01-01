import { realCatalog } from '../../testing/catalog-fixture';
import { CHAOS_BAGS, CHAOS_ITEMS, chaosRun, storageOf } from '../../testing/run-fixture';
import { isSubclassCode, type SubclassCode } from '../api/contract';
import { relicHasRoom, subclassCards, subclassName } from './subclass-view';

function subclass(value: string): SubclassCode {
  if (!isSubclassCode(value)) throw new Error(`not a SubclassCode: ${value}`);
  return value;
}

const FULL_STARTER = Array.from({ length: 12 }, (_, index) => ({
  id: `fish${String(index).padStart(4, '0')}`,
  code: 'DRIED_FISH',
  x: 2 + (index % 4),
  y: 2 + Math.floor(index / 4),
}));

describe('relicHasRoom (GDD 2.1 "Đặt Relic")', () => {
  it('finds a free cell of STARTER_BACKPACK when the class bag is full', () => {
    expect(relicHasRoom(chaosRun(), realCatalog)).toBe(true);
  });

  it('finds the Storage Box when both scanned bags are full and it holds fewer than 12', () => {
    const run = chaosRun({ items: [...CHAOS_ITEMS, ...FULL_STARTER], storage: storageOf(11) });
    expect(relicHasRoom(run, realCatalog)).toBe(true);
  });

  it('has no room when both scanned bags are full and the Storage Box holds 12', () => {
    const run = chaosRun({ items: [...CHAOS_ITEMS, ...FULL_STARTER], storage: storageOf(12) });
    expect(relicHasRoom(run, realCatalog)).toBe(false);
  });

  it('does not scan an extra bag', () => {
    const run = chaosRun({
      bags: [...CHAOS_BAGS, { id: 'bag00003', code: 'LEATHER_POUCH', x: 0, y: 0 }],
      items: [...CHAOS_ITEMS, ...FULL_STARTER],
      storage: storageOf(12),
    });
    expect(relicHasRoom(run, realCatalog)).toBe(false);
  });
});

describe('subclassCards', () => {
  it('draws each offered relic with its sprite, Subclass name and full tooltip, in offer order', () => {
    const cards = subclassCards(
      [subclass('ABYSSAL_CRY'), subclass('NIGHT_OWL'), subclass('FATIGUE_MONARCH')],
      realCatalog,
      new Set(),
    );
    expect(cards.map(({ code, name, sprite }) => [code, name, sprite])).toEqual([
      ['ABYSSAL_CRY', 'Chúa Tể Ưu Tư', 'assets/sprites/ABYSSAL_CRY.webp'],
      ['NIGHT_OWL', 'Ma Cà Rồng Khuya', 'assets/sprites/NIGHT_OWL.webp'],
      ['FATIGUE_MONARCH', 'Bất Tử Trầm Luân', 'assets/sprites/FATIGUE_MONARCH.webp'],
    ]);
    const nightOwl = cards[1]?.tooltip;
    expect(nightOwl?.rarity).toBe('UNIQUE');
    expect(nightOwl?.price).toBe('0g');
    expect(nightOwl?.effects.length).toBeGreaterThan(0);
  });

  it('refuses a Subclass with no relic item in the catalog', () => {
    expect(() =>
      subclassCards(
        [subclass('NIGHT_OWL'), subclass('NIGHT_OWL'), subclass('NO_SUCH_RELIC')],
        realCatalog,
        new Set(),
      ),
    ).toThrow(/NO_SUCH_RELIC/);
  });
});

describe('subclassName', () => {
  it('names a Subclass by the vi name of its relic', () => {
    expect(subclassName(realCatalog, subclass('NIGHT_OWL'))).toBe('Ma Cà Rồng Khuya');
  });
});
