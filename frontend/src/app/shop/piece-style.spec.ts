import { RARITIES } from '../api/contract';
import { catalogBag, itemCode, realCatalog } from '../../testing/catalog-fixture';
import { placeShape, type GridPoint, type Rotation, type Shape } from '../grid-geometry/polyomino';
import {
  CELL_PX,
  footprintMap,
  LONE_POCKET_PATCH,
  pieceThumbnail,
  pocketPatchMask,
  pocketPatchAtlasPx,
  pocketPatchPosition,
  pocketPatchSrc,
  MARKET_SLOT_FRAME,
  raritySymbol,
  spriteBox,
  STORAGE_SLOT_FRAME,
  thumbnailCellPx,
  type SpriteBox,
} from './piece-style';
const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];
const pieces = [...realCatalog.items.values(), ...realCatalog.bags.values()];
function shapeOf(code: string): Shape {
  const piece = pieces.find((candidate) => candidate.code === code);
  if (piece === undefined) throw new Error(`catalog has no piece ${code}`);
  return piece.cells;
}
function coveredRect({ left, top, width, height, rotation }: SpriteBox) {
  const [coveredWidth, coveredHeight] =
    rotation === 90 || rotation === 270 ? [height, width] : [width, height];
  return {
    left: left + (width - coveredWidth) / 2,
    top: top + (height - coveredHeight) / 2,
    width: coveredWidth,
    height: coveredHeight,
  };
}
function footprintRect(cells: Shape, rotation: Rotation, anchor: { x: number; y: number }) {
  const placed = placeShape({ cells, rotation, anchor });
  const xs = placed.map((cell) => cell.x);
  const ys = placed.map((cell) => cell.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    origin: { x, y },
    rect: {
      left: x * CELL_PX,
      top: y * CELL_PX,
      width: (Math.max(...xs) - x + 1) * CELL_PX,
      height: (Math.max(...ys) - y + 1) * CELL_PX,
    },
  };
}
describe('piece sprites', () => {
  it('uses 64px grid cells', () => {
    expect(CELL_PX).toBe(64);
  });
  it('maps all 96 items and 9 bags of the catalog to assets/sprites/<CODE>.webp', () => {
    expect(realCatalog.items.size).toBe(96);
    expect(realCatalog.bags.size).toBe(9);
    for (const piece of pieces) {
      const thumbnail = pieceThumbnail(realCatalog, piece.code, STORAGE_SLOT_FRAME);
      expect(thumbnail.sprite.src).toBe(`assets/sprites/${piece.code}.webp`);
      expect(thumbnail.border).toMatch(/^border-rarity-[a-z]+$/);
      expect(Object.keys(thumbnail).sort()).toEqual(['border', 'code', 'name', 'sprite']);
    }
  });
  it('draws a grid sprite 1:1 at 64px per cell of the unrotated shape', () => {
    const sprite = spriteBox({
      code: itemCode('PIXEL_PIG_SPEAR'),
      cells: shapeOf('PIXEL_PIG_SPEAR'),
      rotation: 0,
      origin: { x: 3, y: 1 },
    });
    expect(sprite).toEqual({
      src: 'assets/sprites/PIXEL_PIG_SPEAR.webp',
      left: 192,
      top: 64,
      width: 64,
      height: 192,
      rotation: 0,
      transform: 'rotate(0deg)',
    });
  });
  it('turns a 1×3 sprite about its centre onto the 3×1 footprint at 90°', () => {
    const sprite = spriteBox({
      code: itemCode('PIXEL_PIG_SPEAR'),
      cells: shapeOf('PIXEL_PIG_SPEAR'),
      rotation: 90,
      origin: { x: 2, y: 4 },
    });
    expect(sprite).toMatchObject({ left: 192, top: 192, width: 64, height: 192 });
    expect(sprite.transform).toBe('rotate(90deg)');
    expect(coveredRect(sprite)).toEqual({ left: 128, top: 256, width: 192, height: 64 });
  });
  it('covers exactly the rotated footprint for every catalog shape and rotation', () => {
    for (const piece of pieces) {
      for (const rotation of ROTATIONS) {
        const { origin, rect } = footprintRect(piece.cells, rotation, { x: 3, y: 2 });
        const sprite = spriteBox({ code: piece.code, cells: piece.cells, rotation, origin });
        expect({ code: piece.code, rotation, rect: coveredRect(sprite) }).toEqual({
          code: piece.code,
          rotation,
          rect,
        });
      }
    }
  });
  it('shrinks thumbnails only by whole factors, and only when 1:1 does not fit', () => {
    expect(thumbnailCellPx(shapeOf('BELUGA'), MARKET_SLOT_FRAME)).toBe(64);
    expect(thumbnailCellPx(shapeOf('PIGGY_BANK'), MARKET_SLOT_FRAME)).toBe(64);
    expect(thumbnailCellPx(shapeOf('POP_CAT'), MARKET_SLOT_FRAME)).toBe(64);
    expect(thumbnailCellPx(shapeOf('PIXEL_PIG_SPEAR'), MARKET_SLOT_FRAME)).toBe(32);
    expect(thumbnailCellPx(shapeOf('BELUGA'), STORAGE_SLOT_FRAME)).toBe(64);
    expect(thumbnailCellPx(shapeOf('MOTORBIKE_HELMET'), STORAGE_SLOT_FRAME)).toBe(32);
    expect(thumbnailCellPx(shapeOf('PIXEL_PIG_SPEAR'), STORAGE_SLOT_FRAME)).toBe(16);
    expect(thumbnailCellPx(shapeOf('STARTER_BACKPACK'), STORAGE_SLOT_FRAME)).toBe(16);
    for (const piece of pieces) {
      for (const frame of [MARKET_SLOT_FRAME, STORAGE_SLOT_FRAME]) {
        expect(CELL_PX % thumbnailCellPx(piece.cells, frame)).toBe(0);
      }
    }
  });
  it('fits and rotates all 6 non-rectangular polyomino shapes (L-3, T-4, Z-4, L-4, U-5, +) cleanly', () => {
    const polyominos = [
      { code: 'BOOMERANG_SANDAL', marketPx: 64, storagePx: 32, cells: 3, cols: 2, rows: 2 },
      { code: 'CAT_TREE_TOWER', marketPx: 32, storagePx: 16, cells: 4, cols: 3, rows: 2 },
      { code: 'STREET_BARRICADE_Z', marketPx: 32, storagePx: 16, cells: 4, cols: 3, rows: 2 },
      { code: 'SCOOTER_EXHAUST_L', marketPx: 32, storagePx: 16, cells: 4, cols: 2, rows: 3 },
      { code: 'FORTUNE_CAT_SHRINE_U', marketPx: 32, storagePx: 16, cells: 5, cols: 3, rows: 2 },
      { code: 'HOTPOT_FIVE_TOPPING_PLUS', marketPx: 32, storagePx: 16, cells: 5, cols: 3, rows: 3 },
    ] as const;
    for (const entry of polyominos) {
      const shape = shapeOf(entry.code);
      expect(thumbnailCellPx(shape, MARKET_SLOT_FRAME)).toBe(entry.marketPx);
      expect(thumbnailCellPx(shape, STORAGE_SLOT_FRAME)).toBe(entry.storagePx);
      const map = footprintMap(shape);
      expect([map.columns, map.rows, map.occupied.filter(Boolean).length]).toEqual([
        entry.cols,
        entry.rows,
        entry.cells,
      ]);
      for (const rotation of ROTATIONS) {
        const { origin, rect } = footprintRect(shape, rotation, { x: 2, y: 2 });
        const sprite = spriteBox({ code: itemCode(entry.code), cells: shape, rotation, origin });
        expect(coveredRect(sprite)).toEqual(rect);
      }
    }
  });
  it('maps the unrotated footprint row by row, empty cells included', () => {
    expect(footprintMap(shapeOf('BELUGA'))).toEqual({ columns: 1, rows: 1, occupied: [true] });
    expect(footprintMap(shapeOf('PIXEL_PIG_SPEAR'))).toEqual({
      columns: 1,
      rows: 3,
      occupied: [true, true, true],
    });
    for (const piece of pieces) {
      const map = footprintMap(piece.cells);
      expect(map.occupied.length).toBe(map.columns * map.rows);
      expect(map.occupied.filter(Boolean).length).toBe(piece.cells.length);
    }
  });
  it('gives Storage Box slots the 64px cell of the Balo grid', () => {
    expect(STORAGE_SLOT_FRAME).toEqual({ width: CELL_PX, height: CELL_PX });
  });
  it('marks each of the 6 rarities with its own symbol file and Vietnamese label', () => {
    const symbols = RARITIES.map(raritySymbol);
    expect(new Set(symbols.map(({ src }) => src)).size).toBe(6);
    expect(new Set(symbols.map(({ label }) => label)).size).toBe(6);
    for (const [index, rarity] of RARITIES.entries()) {
      expect(symbols[index].src).toBe(`assets/ui/rarity-${rarity.toLowerCase()}.webp`);
    }
  });
  it('refuses a sprite that no whole-factor thumbnail fits', () => {
    expect(() => thumbnailCellPx(shapeOf('STARTER_BACKPACK'), { width: 32, height: 32 })).toThrow(
      /4×3 sprite does not fit a 32×32 frame/,
    );
  });
});
const N = 1;
const E = 2;
const S = 4;
const W = 8;
function at(x: number, y: number): GridPoint {
  return { x, y };
}
function masks(cells: readonly GridPoint[]): number[] {
  return cells.map((cell) => pocketPatchMask(cells, cell));
}
describe('pocketPatchMask', () => {
  it('joins a 1×3 bag along its column only', () => {
    expect(masks([at(0, 0), at(0, 1), at(0, 2)])).toEqual([S, N + S, N]);
  });
  it('joins each cell of a 2×2 bag to its 2 neighbours', () => {
    expect(masks([at(0, 0), at(1, 0), at(0, 1), at(1, 1)])).toEqual([E + S, S + W, N + E, N + W]);
  });
  it('gives the corner, edge and middle cells of the 4×3 STARTER_BACKPACK their masks, wherever it lies', () => {
    const cells = catalogBag('STARTER_BACKPACK').cells.map(({ dx, dy }) => at(2 + dx, 2 + dy));
    const maskAt = (x: number, y: number) => pocketPatchMask(cells, at(2 + x, 2 + y));
    expect(cells).toHaveLength(12);
    expect([maskAt(0, 0), maskAt(3, 0), maskAt(0, 2), maskAt(3, 2)]).toEqual([
      E + S,
      S + W,
      N + E,
      N + W,
    ]);
    expect([maskAt(1, 0), maskAt(3, 1), maskAt(2, 2), maskAt(0, 1)]).toEqual([
      E + S + W,
      N + S + W,
      N + E + W,
      N + E + S,
    ]);
    expect([maskAt(1, 1), maskAt(2, 1)]).toEqual([N + E + S + W, N + E + S + W]);
  });
  it('joins an L-shaped bag around its corner', () => {
    expect(masks([at(0, 0), at(0, 1), at(0, 2), at(1, 2)])).toEqual([S, N + S, N + E, W]);
  });
  it('is the lone patch for a cell with no neighbour of its bag', () => {
    expect(pocketPatchMask([at(4, 4)], at(4, 4))).toBe(LONE_POCKET_PATCH);
    expect(pocketPatchMask([], at(0, 0))).toBe(LONE_POCKET_PATCH);
  });
});
describe('pocketPatchPosition', () => {
  it('picks the 64px tile at column mask mod 4, row floor(mask / 4) of the 4×4 atlas', () => {
    expect([0, 1, 3, 4, 6, 9, 12, 15].map((mask) => pocketPatchPosition(mask, CELL_PX))).toEqual([
      '0px 0px',
      '-64px 0px',
      '-192px 0px',
      '0px -64px',
      '-128px -64px',
      '-64px -128px',
      '0px -192px',
      '-192px -192px',
    ]);
  });
  it('steps by the cell size, so a 32px Battle cell reads the atlas at half scale', () => {
    expect([0, 1, 6, 15].map((mask) => pocketPatchPosition(mask, 32))).toEqual([
      '0px 0px',
      '-32px 0px',
      '-64px -32px',
      '-96px -96px',
    ]);
    expect([64, 32].map(pocketPatchAtlasPx)).toEqual([256, 128]);
  });
});
describe('pocketPatchSrc', () => {
  it('names the atlas of the class pool', () => {
    expect((['ALL', 'CHAOS', 'RICH', 'EMO', 'TECH'] as const).map(pocketPatchSrc)).toEqual([
      'assets/ui/pocket-patch-all.webp',
      'assets/ui/pocket-patch-chaos.webp',
      'assets/ui/pocket-patch-rich.webp',
      'assets/ui/pocket-patch-emo.webp',
      'assets/ui/pocket-patch-tech.webp',
    ]);
  });
});
