import { realCatalog } from '../../../testing/catalog-fixture';
import { goldenReplay } from '../../../testing/replay-fixture';
import { ARENA_HALF } from '../arena-screen/arena-screen';
import { arenaBackpackView, battleCellPx, openCellBox } from './arena-backpack-view';

const box = (width: number, height: number) => ({ x: 0, y: 0, width, height });

describe('battleCellPx', () => {
  it('uses 48px cells when both backpacks fit their half', () => {
    expect(battleCellPx(box(6, 3), box(9, 6), ARENA_HALF)).toBe(48);
  });

  it('falls back to 32px for both sides when either backpack does not fit at 48px', () => {
    expect(battleCellPx(box(6, 3), box(9, 7), ARENA_HALF)).toBe(32);
    expect(battleCellPx(box(9, 7), box(2, 2), { width: 400, height: 400 })).toBe(32);
  });

  it('fits the full 9×7 grid at 32px', () => {
    expect(battleCellPx(box(9, 7), box(9, 7), ARENA_HALF)).toBe(32);
  });

  it('refuses a half too small for 32px cells', () => {
    expect(() => battleCellPx(box(9, 7), box(1, 1), { width: 100, height: 100 })).toThrow();
  });
});

describe('arenaBackpackView', () => {
  const { leftGrid } = goldenReplay('chaos-vs-rich').started;

  it('crops the backpack to the bounding box of its open cells', () => {
    expect(openCellBox(leftGrid, realCatalog)).toEqual({ x: 2, y: 2, width: 6, height: 3 });
    const view = arenaBackpackView(leftGrid, realCatalog, 48);
    expect([view.width, view.height]).toEqual([288, 144]);
    const cells = view.bags.flatMap((bag) => bag.cells);
    expect(cells).toHaveLength(16);
    expect(Math.min(...cells.map((cell) => cell.x))).toBe(0);
    expect(Math.min(...cells.map((cell) => cell.y))).toBe(0);
  });

  it('draws class bag cells with the class pocket tile', () => {
    const view = arenaBackpackView(leftGrid, realCatalog, 32);
    expect(view.bags.map((bag) => bag.pocket)).toEqual([
      'assets/ui/pocket-tile.png',
      'assets/ui/pocket-tile-CHAOS.png',
    ]);
  });

  it('sizes and places item sprites at the battle cell size', () => {
    const popCat = arenaBackpackView(leftGrid, realCatalog, 32).items.find(
      (item) => item.code === 'POP_CAT',
    );
    expect(popCat?.sprite).toEqual(
      expect.objectContaining({ left: 4 * 32, top: 0, width: 32, height: 64 }),
    );
  });
});
