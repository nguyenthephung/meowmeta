import type { ClassCode, ClassPool, ItemCode, Rarity } from '../api/contract';
import { RARITY_NAMES } from '../i18n/strings.vi';
import type { GameCatalog } from '../catalog/catalog-parser';
import type { GridPoint, Rotation, Shape } from '../grid-geometry/polyomino';
import { pieceDef } from './board';
export const RARITY_BORDER: Readonly<Record<Rarity, string>> = {
  COMMON: 'border-rarity-common',
  RARE: 'border-rarity-rare',
  EPIC: 'border-rarity-epic',
  LEGENDARY: 'border-rarity-legendary',
  GODLY: 'border-rarity-godly',
  UNIQUE: 'border-rarity-unique',
};
export type RarityClothSrc = `assets/ui/market/cloth-${Lowercase<Rarity>}.png`;
export const RARITY_CLOTH: Readonly<Record<Rarity, RarityClothSrc>> = {
  COMMON: 'assets/ui/market/cloth-common.png',
  RARE: 'assets/ui/market/cloth-rare.png',
  EPIC: 'assets/ui/market/cloth-epic.png',
  LEGENDARY: 'assets/ui/market/cloth-legendary.png',
  GODLY: 'assets/ui/market/cloth-godly.png',
  UNIQUE: 'assets/ui/market/cloth-unique.png',
};
export type RaritySymbolSrc = `assets/ui/rarity-${Lowercase<Rarity>}.png`;
export interface RaritySymbol {
  readonly src: RaritySymbolSrc;
  readonly label: string;
}
const RARITY_SYMBOLS: Readonly<Record<Rarity, RaritySymbol>> = {
  COMMON: { src: 'assets/ui/rarity-common.png', label: RARITY_NAMES.COMMON },
  RARE: { src: 'assets/ui/rarity-rare.png', label: RARITY_NAMES.RARE },
  EPIC: { src: 'assets/ui/rarity-epic.png', label: RARITY_NAMES.EPIC },
  LEGENDARY: { src: 'assets/ui/rarity-legendary.png', label: RARITY_NAMES.LEGENDARY },
  GODLY: { src: 'assets/ui/rarity-godly.png', label: RARITY_NAMES.GODLY },
  UNIQUE: { src: 'assets/ui/rarity-unique.png', label: RARITY_NAMES.UNIQUE },
};
export function raritySymbol(rarity: Rarity): RaritySymbol {
  return RARITY_SYMBOLS[rarity];
}
export type PriceTagSymbolSrc = `assets/ui/rarity-${Lowercase<Rarity>}-24.png`;
export interface PriceTagSymbol {
  readonly src: PriceTagSymbolSrc;
  readonly label: string;
}
const PRICE_TAG_SYMBOLS: Readonly<Record<Rarity, PriceTagSymbol>> = {
  COMMON: { src: 'assets/ui/rarity-common-24.png', label: RARITY_NAMES.COMMON },
  RARE: { src: 'assets/ui/rarity-rare-24.png', label: RARITY_NAMES.RARE },
  EPIC: { src: 'assets/ui/rarity-epic-24.png', label: RARITY_NAMES.EPIC },
  LEGENDARY: { src: 'assets/ui/rarity-legendary-24.png', label: RARITY_NAMES.LEGENDARY },
  GODLY: { src: 'assets/ui/rarity-godly-24.png', label: RARITY_NAMES.GODLY },
  UNIQUE: { src: 'assets/ui/rarity-unique-24.png', label: RARITY_NAMES.UNIQUE },
};
export function priceTagSymbol(rarity: Rarity): PriceTagSymbol {
  return PRICE_TAG_SYMBOLS[rarity];
}
export const CELL_PX = 64;
const THUMBNAIL_CELL_PX = [CELL_PX, CELL_PX / 2, CELL_PX / 4] as const;
export type SpriteSrc = `assets/sprites/${string}.png`;
export function spriteSrc(code: ItemCode | ClassCode): SpriteSrc {
  return `assets/sprites/${code}.png`;
}
const POCKET_PATCH_FILE = {
  ALL: 'all',
  CHAOS: 'chaos',
  RICH: 'rich',
  EMO: 'emo',
  TECH: 'tech',
} as const satisfies Readonly<Record<ClassPool, string>>;
export type PocketPatchSrc = `assets/ui/pocket-patch-${(typeof POCKET_PATCH_FILE)[ClassPool]}.png`;
export function pocketPatchSrc(classPool: ClassPool): PocketPatchSrc {
  return `assets/ui/pocket-patch-${POCKET_PATCH_FILE[classPool]}.png`;
}
const SAME_BAG_NORTH = 1;
const SAME_BAG_EAST = 2;
const SAME_BAG_SOUTH = 4;
const SAME_BAG_WEST = 8;
const POCKET_PATCH_COLUMNS = 4;
export const LONE_POCKET_PATCH = 0;
export function pocketPatchMask(bagCells: readonly GridPoint[], cell: GridPoint): number {
  const sameBag = (dx: number, dy: number, bit: number) =>
    bagCells.some(({ x, y }) => x === cell.x + dx && y === cell.y + dy) ? bit : 0;
  return (
    sameBag(0, -1, SAME_BAG_NORTH) +
    sameBag(1, 0, SAME_BAG_EAST) +
    sameBag(0, 1, SAME_BAG_SOUTH) +
    sameBag(-1, 0, SAME_BAG_WEST)
  );
}
export function pocketPatchPosition(mask: number): string {
  const column = mask % POCKET_PATCH_COLUMNS;
  const row = Math.floor(mask / POCKET_PATCH_COLUMNS);
  return `${-column * CELL_PX}px ${-row * CELL_PX}px`;
}
export type BattlePocketTileSrc = `assets/ui/pocket-tile-dark${'' | `-${ClassCode}`}.png`;
export function battlePocketTileSrc(classPool: ClassPool): BattlePocketTileSrc {
  return classPool === 'ALL'
    ? 'assets/ui/pocket-tile-dark.png'
    : `assets/ui/pocket-tile-dark-${classPool}.png`;
}
export interface Footprint {
  readonly columns: number;
  readonly rows: number;
}
export function footprint(cells: Shape): Footprint {
  return {
    columns: Math.max(...cells.map((cell) => cell.dx)) + 1,
    rows: Math.max(...cells.map((cell) => cell.dy)) + 1,
  };
}
export interface FootprintMap extends Footprint {
  readonly occupied: readonly boolean[];
}
export function footprintMap(cells: Shape): FootprintMap {
  const { columns, rows } = footprint(cells);
  const taken = new Set(cells.map(({ dx, dy }) => dy * columns + dx));
  return {
    columns,
    rows,
    occupied: Array.from({ length: columns * rows }, (_, index) => taken.has(index)),
  };
}
function isQuarterTurned(rotation: Rotation): boolean {
  return rotation === 90 || rotation === 270;
}
export interface SpriteBox {
  readonly src: SpriteSrc;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: Rotation;
  readonly transform: string;
}
export interface SpritePlacement {
  readonly code: ItemCode;
  readonly cells: Shape;
  readonly rotation: Rotation;
  readonly origin: GridPoint;
  readonly cellPx?: number;
}
function centredRotationOffset(size: number, turnedSize: number): number {
  return (turnedSize - size) / 2;
}
export function spriteBox({
  code,
  cells,
  rotation,
  origin,
  cellPx = CELL_PX,
}: SpritePlacement): SpriteBox {
  const { columns, rows } = footprint(cells);
  const width = columns * cellPx;
  const height = rows * cellPx;
  const [turnedWidth, turnedHeight] = isQuarterTurned(rotation) ? [height, width] : [width, height];
  return {
    src: spriteSrc(code),
    left: origin.x * cellPx + centredRotationOffset(width, turnedWidth),
    top: origin.y * cellPx + centredRotationOffset(height, turnedHeight),
    width,
    height,
    rotation,
    transform: `rotate(${rotation}deg)`,
  };
}
export interface Frame {
  readonly width: number;
  readonly height: number;
}
export const MARKET_SLOT_FRAME: Frame = { width: 2 * CELL_PX, height: 2 * CELL_PX };
export const STORAGE_SLOT_FRAME: Frame = { width: CELL_PX, height: CELL_PX };
export function thumbnailCellPx(cells: Shape, frame: Frame): number {
  const { columns, rows } = footprint(cells);
  const fit = THUMBNAIL_CELL_PX.find(
    (cellPx) => columns * cellPx <= frame.width && rows * cellPx <= frame.height,
  );
  if (fit === undefined) {
    throw new Error(
      `a ${columns}×${rows} sprite does not fit a ${frame.width}×${frame.height} frame`,
    );
  }
  return fit;
}
export interface PieceThumbnail {
  readonly code: ItemCode;
  readonly name: string;
  readonly border: string;
  readonly sprite: SpriteBox;
}
export function pieceThumbnail(catalog: GameCatalog, code: ItemCode, frame: Frame): PieceThumbnail {
  const piece = pieceDef(catalog, code);
  return {
    code,
    name: piece.name.vi,
    border: RARITY_BORDER[piece.rarity],
    sprite: spriteBox({
      code,
      cells: piece.cells,
      rotation: 0,
      origin: { x: 0, y: 0 },
      cellPx: thumbnailCellPx(piece.cells, frame),
    }),
  };
}
