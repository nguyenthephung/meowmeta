import type { GridSnapshot } from '../../api/battle-replay';
import { PERMILLE } from '../../api/contract-limits';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { placeShape } from '../../grid-geometry/polyomino';
import {
  backpackView,
  boundingBox,
  type BagView,
  type Box,
  type ItemView,
} from '../../shop/backpack-grid/backpack-view';
import { boardBags } from '../../shop/board';
import type { Frame } from '../../shop/piece-style';

export const BATTLE_CELL_PX = [64, 32] as const;
export type BattleCellPx = (typeof BATTLE_CELL_PX)[number];

const NO_CELLS: Box = { x: 0, y: 0, width: 0, height: 0 };

/** The bounding box of the open cells, i.e. the cells of the placed bags. */
export function openCellBox(grid: GridSnapshot, catalog: GameCatalog): Box {
  const cells = boardBags({ ...grid, storage: [], recipeLinks: [] }, catalog).flatMap(placeShape);
  return cells.length === 0 ? NO_CELLS : boundingBox(cells);
}

/** 64px cells (1:1) when both open-cell boxes fit their half of the Battle screen at 64px, else 32px (1:2) (GDD 7.1, Q5 (a)). */
export function battleCellPx(left: Box, right: Box, half: Frame): BattleCellPx {
  const fits = (cellPx: number) =>
    [left, right].every(
      ({ width, height }) => width * cellPx <= half.width && height * cellPx <= half.height,
    );
  const cellPx = BATTLE_CELL_PX.find(fits);
  if (cellPx === undefined) {
    throw new Error(
      `a ${left.width}×${left.height} or ${right.width}×${right.height} backpack does not fit ${half.width}×${half.height} at 32px`,
    );
  }
  return cellPx;
}

export interface ArenaBackpackView {
  readonly width: number;
  readonly height: number;
  readonly bags: readonly BagView[];
  readonly items: readonly ItemView[];
}

function shifted<T extends { readonly x: number; readonly y: number }>(cell: T, box: Box): T {
  return { ...cell, x: cell.x - box.x, y: cell.y - box.y };
}

/** The open cells and items of one backpack, cropped to `openCellBox` and drawn at `cellPx`. */
export function arenaBackpackView(
  grid: GridSnapshot,
  catalog: GameCatalog,
  cellPx: BattleCellPx,
): ArenaBackpackView {
  const box = openCellBox(grid, catalog);
  const view = backpackView({ ...grid, storage: [], recipeLinks: [] }, catalog, undefined, cellPx);
  const offsetLeft = box.x * cellPx;
  const offsetTop = box.y * cellPx;
  return {
    width: box.width * cellPx,
    height: box.height * cellPx,
    bags: view.bags.map((bag) => ({
      ...bag,
      cells: bag.cells.map((cell) => shifted(cell, box)),
    })),
    items: view.items.map((item) => ({
      ...item,
      cells: item.cells.map((cell) => shifted(cell, box)),
      box: shifted(item.box, box),
      sprite: {
        ...item.sprite,
        left: item.sprite.left - offsetLeft,
        top: item.sprite.top - offsetTop,
      },
    })),
  };
}

export const RING_STEPS_PER_CELL = 16;

export interface RingShade {
  readonly heightPx: number;
  readonly front: boolean;
}

/**
 * The uncharged part of a cooldown ring drawn as a shade over each item cell (same order as `item.cells`): the charge
 * rises from the bottom of the item's box in steps of `cellPx / 16`, and `front` marks the cell holding its top edge.
 */
export function ringShades(
  item: ItemView,
  ringPermille: number,
  cellPx: BattleCellPx,
): RingShade[] {
  const steps = item.box.height * RING_STEPS_PER_CELL;
  const chargedPx = (Math.floor((ringPermille * steps) / PERMILLE) * cellPx) / RING_STEPS_PER_CELL;
  const shadePx = item.box.height * cellPx - chargedPx;
  return item.cells.map((cell) => {
    const above = (cell.y - item.box.y) * cellPx;
    const heightPx = Math.min(cellPx, Math.max(0, shadePx - above));
    return { heightPx, front: shadePx > above && shadePx <= above + cellPx && chargedPx > 0 };
  });
}
