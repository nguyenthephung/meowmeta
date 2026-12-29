import { RARITIES } from '../api/contract';
import { itemCode, realCatalog } from '../../testing/catalog-fixture';
import { placeShape, type Rotation, type Shape } from '../grid-geometry/polyomino';
import {
  CELL_PX,
  footprintMap,
  pieceThumbnail,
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
  it('maps all 84 items and 9 bags of the catalog to assets/sprites/<CODE>.png', () => {
    expect(realCatalog.items.size).toBe(84);
    expect(realCatalog.bags.size).toBe(9);
    for (const piece of pieces) {
      const thumbnail = pieceThumbnail(realCatalog, piece.code, STORAGE_SLOT_FRAME);
      expect(thumbnail.sprite.src).toBe(`assets/sprites/${piece.code}.png`);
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
      src: 'assets/sprites/PIXEL_PIG_SPEAR.png',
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
      expect(symbols[index].src).toBe(`assets/ui/rarity-${rarity.toLowerCase()}.png`);
    }
  });
  it('refuses a sprite that no whole-factor thumbnail fits', () => {
    expect(() => thumbnailCellPx(shapeOf('STARTER_BACKPACK'), { width: 32, height: 32 })).toThrow(
      /4×3 sprite does not fit a 32×32 frame/,
    );
  });
});
