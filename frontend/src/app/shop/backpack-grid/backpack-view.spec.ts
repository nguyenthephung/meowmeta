import { parseRunState } from '../../api/run-state';
import { catalogItem, instanceId, realCatalog } from '../../../testing/catalog-fixture';
import { boardItem } from '../board';
import { backpackView } from './backpack-view';

function backpackOf(
  items: { id: string; code: string; x: number; y: number }[],
  recipeLinks: unknown[] = [],
) {
  return parseRunState({
    runId: '7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47',
    classCode: 'CHAOS',
    round: 1,
    hearts: 5,
    trophies: 0,
    gold: 11,
    economy: { winStreak: 0, lossStreak: 0, lastIncome: { base: 7, interest: 0, streak: 0 } },
    status: 'IN_PROGRESS',
    phase: 'SHOP',
    backpack: {
      bags: [
        {
          bagInstanceId: 'bag00001',
          bagCode: 'STARTER_BACKPACK',
          anchor: { x: 2, y: 2 },
          rotation: 0,
        },
        {
          bagInstanceId: 'bag00002',
          bagCode: 'CHAOS_POTTY_BAG',
          anchor: { x: 6, y: 2 },
          rotation: 0,
        },
      ],
      items: items.map(({ id, code, x, y }) => ({
        itemInstanceId: id,
        itemCode: code,
        anchor: { x, y },
        rotation: 0,
      })),
      storage: [],
      recipeLinks,
    },
    shop: {
      slots: [0, 1, 2, 3, 4].map((slotIndex) => ({ slotIndex, reserved: false })),
      rollCost: 2,
      freeRolls: 0,
    },
    buildStats: { dpsMilli: 0, staminaUseMilliPerSec: 0, staminaRegenMilliPerSec: 1000 },
  }).backpack;
}

describe('backpackView', () => {
  const chaos = backpackView(
    backpackOf([
      { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
      { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
    ]),
    realCatalog,
  );

  it('lists all 63 cells with only bag cells open', () => {
    expect(chaos.cells).toHaveLength(63);
    expect(chaos.cells.filter((cell) => cell.open)).toHaveLength(16);
  });

  it('draws each item on its cells with its catalog name and rarity', () => {
    expect(chaos.items.map(({ code, name, rarity, box }) => ({ code, name, rarity, box }))).toEqual(
      [
        {
          code: 'POP_CAT',
          name: 'Pop Cat',
          rarity: 'COMMON',
          box: { x: 6, y: 2, width: 1, height: 2 },
        },
        {
          code: 'HONEYCOMB_SANDAL',
          name: 'Dép Tổ Ong',
          rarity: 'COMMON',
          box: { x: 7, y: 2, width: 1, height: 2 },
        },
      ],
    );
  });

  it('borders only the outer edges of a multi-cell item', () => {
    const [top, bottom] = chaos.items[0].cells;
    expect(top.edges).toEqual({ top: true, right: true, bottom: false, left: true });
    expect(bottom.edges).toEqual({ top: false, right: true, bottom: true, left: true });
  });

  it('shows the grey star cells of Pop Cat and no off-grid or locked ones', () => {
    expect(chaos.stars.map(({ x, y, lit }) => ({ x, y, lit }))).toEqual([
      { x: 5, y: 2, lit: false },
      { x: 7, y: 2, lit: false },
      { x: 5, y: 3, lit: false },
      { x: 7, y: 3, lit: false },
    ]);
  });

  it('lights a star covered by a matching item', () => {
    const view = backpackView(
      backpackOf([
        { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
        { id: 'item0003', code: 'BIRD_EYE_CHILI', x: 5, y: 2 },
      ]),
      realCatalog,
    );
    expect(view.stars.find((star) => star.x === 5 && star.y === 2)?.lit).toBe(true);
  });

  it('draws a recipe line between the two item centres in the link colour', () => {
    const view = backpackView(
      backpackOf(
        [
          { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
          { id: 'item0003', code: 'BIRD_EYE_CHILI', x: 5, y: 2 },
        ],
        [
          {
            recipeCode: 'POP_CAT_FLAMETHROWER',
            primaryInstanceId: 'item0001',
            secondaryInstanceId: 'item0003',
            color: 'GOLD',
            locked: false,
          },
        ],
      ),
      realCatalog,
    );
    expect(view.links).toEqual([
      {
        key: 'item0001>item0003',
        recipeCode: 'POP_CAT_FLAMETHROWER',
        primary: 'item0001',
        secondary: 'item0003',
        from: { x: 6.5, y: 3 },
        to: { x: 5.5, y: 2.5 },
        color: 'GOLD',
        locked: false,
      },
    ]);
  });

  it('counts star links per item for the X/Y ★ active tooltip, a 2×2 on two stars of one item once', () => {
    const view = backpackView(
      backpackOf([
        { id: 'item0004', code: 'PIGGY_BANK', x: 4, y: 4 },
        { id: 'item0005', code: 'MOTORBIKE_HELMET', x: 4, y: 2 },
      ]),
      realCatalog,
    );
    const piggy = view.items.find((item) => item.code === 'PIGGY_BANK');
    expect(piggy?.stars).toEqual({ active: 1, total: 4 });
    expect(view.stars.filter((star) => star.lit).map(({ x, y }) => ({ x, y }))).toEqual([
      { x: 4, y: 3 },
      { x: 5, y: 3 },
    ]);
  });

  it('lights the stars a held item would light at its ghost anchor, without the item it would swap out', () => {
    const backpack = backpackOf([
      { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
      { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
    ]);
    const chili = boardItem(
      catalogItem('BIRD_EYE_CHILI'),
      instanceId('heldpreview'),
      { x: 7, y: 3 },
      0,
    );
    const view = backpackView(backpack, realCatalog, {
      held: chili,
      displaced: instanceId('item0002'),
    });
    expect(view.stars.find((star) => star.x === 7 && star.y === 3)?.lit).toBe(true);
    expect(view.items.find((item) => item.code === 'POP_CAT')?.stars).toEqual({
      active: 1,
      total: 4,
    });
  });

  it('fails loudly when the run references an item missing from the catalog', () => {
    expect(() =>
      backpackView(backpackOf([{ id: 'item0009', code: 'UNKNOWN_ITEM', x: 2, y: 2 }]), realCatalog),
    ).toThrow(/UNKNOWN_ITEM/);
  });
});
