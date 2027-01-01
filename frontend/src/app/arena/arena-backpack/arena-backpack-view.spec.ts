import { realCatalog } from '../../../testing/catalog-fixture';
import { goldenReplay } from '../../../testing/replay-fixture';
import { BACKPACK_ZONE } from '../battle-layout';
import { CELL_PX } from '../../shop/piece-style';
import {
  arenaBackpackView,
  BATTLE_CELL_PX,
  battleCellPx,
  openCellBox,
  ringShades,
  spritePose,
} from './arena-backpack-view';
import { strikePose } from '../replay/fx-curves';
import { backpackView } from '../../shop/backpack-grid/backpack-view';

const box = (width: number, height: number) => ({ x: 0, y: 0, width, height });

describe('battleCellPx', () => {
  it('only scales Shop sprites by 1:1 or 1:2', () => {
    expect(BATTLE_CELL_PX).toEqual([CELL_PX, CELL_PX / 2]);
  });
  it('uses 64px cells when both backpacks fit their 448×448 zone', () => {
    expect(battleCellPx(box(6, 3), box(7, 7), BACKPACK_ZONE)).toBe(64);
  });

  it('drops straight to 32px for both sides when either backpack does not fit at 64px', () => {
    expect(battleCellPx(box(6, 3), box(8, 2), BACKPACK_ZONE)).toBe(32);
    expect(battleCellPx(box(2, 2), box(7, 8), BACKPACK_ZONE)).toBe(32);
    expect(battleCellPx(box(9, 7), box(2, 2), { width: 400, height: 400 })).toBe(32);
  });

  it('fits the full 9×7 grid at 32px', () => {
    expect(battleCellPx(box(9, 7), box(9, 7), BACKPACK_ZONE)).toBe(32);
  });

  it('refuses a half too small for 32px cells', () => {
    expect(() => battleCellPx(box(9, 7), box(1, 1), { width: 100, height: 100 })).toThrow();
  });
});

describe('arenaBackpackView', () => {
  const { leftGrid } = goldenReplay('chaos-vs-rich').started;

  it('crops the backpack to the bounding box of its open cells', () => {
    expect(openCellBox(leftGrid, realCatalog)).toEqual({ x: 2, y: 2, width: 6, height: 3 });
    const view = arenaBackpackView(leftGrid, realCatalog, 64);
    expect([view.width, view.height]).toEqual([384, 192]);
    const cells = view.bags.flatMap((bag) => bag.cells);
    expect(cells).toHaveLength(16);
    expect(Math.min(...cells.map((cell) => cell.x))).toBe(0);
    expect(Math.min(...cells.map((cell) => cell.y))).toBe(0);
  });

  it.each(BATTLE_CELL_PX)(
    'draws bag cells from the stitched fabric atlas of the bag class pool at %ipx, as the Shop does',
    (cellPx) => {
      const view = arenaBackpackView(leftGrid, realCatalog, cellPx);
      const shop = backpackView({ ...leftGrid, storage: [], recipeLinks: [] }, realCatalog);
      expect(view.bags.map((bag) => bag.pocket)).toEqual([
        'assets/ui/pocket-patch-all.webp',
        'assets/ui/pocket-patch-chaos.webp',
      ]);
      expect(view.bags.map((bag) => bag.pocket)).toEqual(shop.bags.map((bag) => bag.pocket));
      expect(view.pocketAtlasPx).toBe(4 * cellPx);
      const shopPatches = shop.bags.flatMap((bag) => bag.cells.map((cell) => cell.patch));
      const scale = CELL_PX / cellPx;
      expect(
        view.bags.flatMap((bag) =>
          bag.cells.map((cell) =>
            cell.patch
              .split(' ')
              .map((offset) => `${parseInt(offset, 10) * scale}px`)
              .join(' '),
          ),
        ),
      ).toEqual(shopPatches);
      expect(new Set(shopPatches).size).toBeGreaterThan(1);
    },
  );

  it('sizes and places item sprites at the battle cell size', () => {
    const popCat = arenaBackpackView(leftGrid, realCatalog, 32).items.find(
      (item) => item.code === 'POP_CAT',
    );
    expect(popCat?.sprite).toEqual(
      expect.objectContaining({ left: 4 * 32, top: 0, width: 32, height: 64 }),
    );
  });
});

describe('ringShades', () => {
  const { leftGrid } = goldenReplay('chaos-vs-rich').started;
  const popCat = (cellPx: 64 | 32) => {
    const item = arenaBackpackView(leftGrid, realCatalog, cellPx).items.find(
      (view) => view.code === 'POP_CAT',
    );
    if (item === undefined) throw new Error('POP_CAT is not in the golden grid');
    return item;
  };
  const shades = (ring: number, cellPx: 64 | 32) =>
    ringShades(popCat(cellPx), ring, cellPx).map(({ heightPx, holdsChargeEdge }) => [
      heightPx,
      holdsChargeEdge,
    ]);

  it('shades the whole item with the charge edge at its foot when the ring is empty, and nothing when it is full', () => {
    expect(shades(0, 32)).toEqual([
      [32, false],
      [32, true],
    ]);
    expect(shades(1000, 64)).toEqual([
      [0, false],
      [0, false],
    ]);
  });

  it('charges from the bottom of the item in 1/16-cell steps at 64px and 32px', () => {
    expect(shades(250, 32)).toEqual([
      [32, false],
      [16, true],
    ]);
    expect(shades(500, 64)).toEqual([
      [64, true],
      [0, false],
    ]);
    expect(shades(560, 64)).toEqual([
      [60, true],
      [0, false],
    ]);
  });
});

describe('spritePose', () => {
  const cell = { width: 64, height: 64 };
  const shadow = (x: number, y: number) => `drop-shadow(${x}px ${y}px 0 #181425)`;

  it('rests with no transform and a 2px hard shadow that falls down the screen at every rotation', () => {
    expect(spritePose('none', 'LEFT', cell, 0)).toEqual({
      translate: null,
      scale: null,
      filter: shadow(0, 2),
    });
    expect(spritePose('none', 'LEFT', cell, 90).filter).toBe(shadow(2, 0));
    expect(spritePose('none', 'LEFT', cell, 180).filter).toBe(shadow(0, -2));
    expect(spritePose('none', 'LEFT', cell, 270).filter).toBe(shadow(-2, 0));
    expect(spritePose(strikePose(2, 'MELEE'), 'RIGHT', cell, 0)).toEqual(
      spritePose('none', 'RIGHT', cell, 0),
    );
  });

  it('lifts 2px then 4px on whole pixels before the trigger, MELEE pulling 4px away from the enemy', () => {
    expect(spritePose(strikePose(-2, 'RANGED'), 'LEFT', cell, 0)).toEqual({
      translate: '0px -2px',
      scale: null,
      filter: shadow(0, 4),
    });
    expect(spritePose(strikePose(-1, 'MELEE'), 'LEFT', cell, 0).translate).toBe('-4px -4px');
    expect(spritePose(strikePose(-1, 'MELEE'), 'RIGHT', cell, 0).translate).toBe('4px -4px');
  });

  it('squashes about the base by shifting the centre a whole number of pixels', () => {
    expect(spritePose(strikePose(-3, 'NONE'), 'LEFT', cell, 0)).toEqual({
      translate: '0px 2px',
      scale: '1.06 0.94',
      filter: shadow(0, 2),
    });
  });

  it('turns white on the trigger tick and lunges toward the enemy from its far edge', () => {
    expect(spritePose(strikePose(0, 'MELEE'), 'LEFT', cell, 0)).toEqual({
      translate: '20px 0px',
      scale: '1.25 0.8',
      filter: `brightness(0) invert(1) ${shadow(0, 6)}`,
    });
    expect(spritePose(strikePose(0, 'MELEE'), 'RIGHT', cell, 0).translate).toBe('-20px 0px');
    expect(spritePose(strikePose(0, 'RANGED'), 'LEFT', cell, 0).translate).toBe('-9px 0px');
  });
});
