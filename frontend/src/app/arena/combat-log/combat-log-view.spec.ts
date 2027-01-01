import { itemCode, realCatalog } from '../../../testing/catalog-fixture';
import { goldenReplay } from '../../../testing/replay-fixture';
import { combatLogView, itemName } from './combat-log-view';

const numbers = (rows: ReturnType<typeof combatLogView>['left']) =>
  rows.map((row) => [
    row.side,
    row.instanceId,
    row.itemCode,
    row.damage.value,
    row.block.value,
    row.heal.value,
  ]);

describe('combatLogView', () => {
  it('lists the exact order and numbers of summary', () => {
    const view = combatLogView(goldenReplay('emo-vs-tech').summary, realCatalog);
    expect(numbers(view.left)).toEqual([
      ['LEFT', 'emoitem1', 'BANANA_CAT', 0, 0, 23],
      ['LEFT', 'emoitem2', 'MEDICAL_MASK', 0, 4, 0],
    ]);
    expect(numbers(view.right)).toEqual([
      ['RIGHT', 'techitem3', 'FEATHER_DUSTER', 119, 0, 0],
      ['RIGHT', 'techitem1', 'HUH_CAT', 0, 0, 0],
      ['RIGHT', 'techitem2', 'DRIED_FISH', 0, 0, 10],
    ]);
  });

  it('names each row from the catalog and draws its sprite', () => {
    const [popCat] = combatLogView(goldenReplay('chaos-vs-rich').summary, realCatalog).left;
    expect(popCat).toEqual(
      expect.objectContaining({
        name: 'Pop Cat',
        sprite: 'assets/sprites/POP_CAT.webp',
      }),
    );
  });

  it('scales every bar of both sides to the largest value on the screen', () => {
    const view = combatLogView(goldenReplay('chaos-vs-rich').summary, realCatalog);
    expect(view.left.map((row) => row.damage.percent)).toEqual([100, (42 * 100) / 45]);
    expect(view.right.map((row) => row.block.percent)).toEqual([(18 * 100) / 45, 0]);
    expect(view.right.map((row) => row.damage.percent)).toEqual([(39 * 100) / 45, 0]);
  });

  it('draws empty bars when nothing dealt, blocked or healed', () => {
    const summary = goldenReplay('rich-vs-emo').summary;
    const idle = {
      left: summary.left.map((stats) => ({
        ...stats,
        damageDealt: 0,
        blockGained: 0,
        hpHealed: 0,
      })),
      right: summary.right.map((stats) => ({
        ...stats,
        damageDealt: 0,
        blockGained: 0,
        hpHealed: 0,
      })),
    };
    const rows = [
      ...combatLogView(idle, realCatalog).left,
      ...combatLogView(idle, realCatalog).right,
    ];
    expect(rows.flatMap((row) => [row.damage, row.block, row.heal])).toEqual(
      Array.from({ length: 12 }, () => ({ value: 0, percent: 0 })),
    );
  });
});

describe('itemName', () => {
  it('throws for an item the catalog does not have', () => {
    expect(() => itemName(realCatalog, itemCode('NOT_IN_CATALOG'))).toThrow(
      'item NOT_IN_CATALOG is not in GET /api/catalog',
    );
  });
});
