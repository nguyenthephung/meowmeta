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
import { battlePocketTileSrc, type BattlePocketTileSrc, type Frame } from '../../shop/piece-style';
import type { Rotation, Side } from '../../api/contract';
import { REST_SHADOW_PX, type StrikePose } from '../replay/fx-curves';

export const BATTLE_CELL_PX = [64, 32] as const;
export type BattleCellPx = (typeof BATTLE_CELL_PX)[number];

const NO_CELLS: Box = { x: 0, y: 0, width: 0, height: 0 };

export function openCellBox(grid: GridSnapshot, catalog: GameCatalog): Box {
  const cells = boardBags({ ...grid, storage: [], recipeLinks: [] }, catalog).flatMap(placeShape);
  return cells.length === 0 ? NO_CELLS : boundingBox(cells);
}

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

export type ArenaBagView = Omit<BagView, 'pocket'> & { readonly pocket: BattlePocketTileSrc };
export interface ArenaBackpackView {
  readonly width: number;
  readonly height: number;
  readonly bags: readonly ArenaBagView[];
  readonly items: readonly ItemView[];
}

function shifted<T extends { readonly x: number; readonly y: number }>(cell: T, box: Box): T {
  return { ...cell, x: cell.x - box.x, y: cell.y - box.y };
}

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
      pocket: battlePocketTileSrc(bag.classPool),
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
  readonly holdsChargeEdge: boolean;
}

function chargedHeightPx(item: ItemView, ringPermille: number, cellPx: BattleCellPx): number {
  const steps = item.box.height * RING_STEPS_PER_CELL;
  const chargedSteps = Math.floor((ringPermille * steps) / PERMILLE);
  return (chargedSteps * cellPx) / RING_STEPS_PER_CELL;
}

export function ringShades(
  item: ItemView,
  ringPermille: number,
  cellPx: BattleCellPx,
): RingShade[] {
  const chargedPx = chargedHeightPx(item, ringPermille, cellPx);
  const chargeEdgeBelowTopPx = item.box.height * cellPx - chargedPx;
  return item.cells.map((cell) => {
    const cellTopPx = (cell.y - item.box.y) * cellPx;
    const cellBottomPx = cellTopPx + cellPx;
    return {
      heightPx: Math.min(cellPx, Math.max(0, chargeEdgeBelowTopPx - cellTopPx)),
      holdsChargeEdge: chargeEdgeBelowTopPx > cellTopPx && chargeEdgeBelowTopPx <= cellBottomPx,
    };
  });
}
export const COOLDOWN_EDGE_PX: Readonly<Record<BattleCellPx, number>> = { 64: 5, 32: 4 };
const TOWARD_ENEMY: Readonly<Record<Side, number>> = { LEFT: 1, RIGHT: -1 };
const SHADOW_INK = '#181425';
const WHITE_OUT = 'brightness(0) invert(1)';
export interface SpritePose {
  readonly translate: string | null;
  readonly scale: string | null;
  readonly filter: string;
}
function hardShadow(lengthPx: number, rotation: Rotation): string {
  const [x, y] = (
    {
      0: [0, lengthPx],
      90: [lengthPx, 0],
      180: [0, -lengthPx],
      270: [-lengthPx, 0],
    } as const
  )[rotation];
  return `drop-shadow(${x}px ${y}px 0 ${SHADOW_INK})`;
}
/** CSS of the leaf sprite for a strike pose; squash origins become whole-pixel offsets around the sprite centre, and the hard drop-shadow always falls down the screen. */
export function spritePose(
  pose: StrikePose | 'none',
  side: Side,
  { width, height }: Frame,
  rotation: Rotation,
): SpritePose {
  if (pose === 'none') {
    return { translate: null, scale: null, filter: hardShadow(REST_SHADOW_PX, rotation) };
  }
  const toward = TOWARD_ENEMY[side];
  const [scaleX, scaleY] = pose.scale;
  const fromFarEdge = pose.origin === 'FAR_EDGE' ? Math.round(((scaleX - 1) * width) / 2) : 0;
  const fromBottom = pose.origin === 'BOTTOM' ? Math.round(((1 - scaleY) * height) / 2) : 0;
  const x = toward * (pose.towardEnemyPx + fromFarEdge) + 0;
  const y = fromBottom - pose.liftPx + 0;
  const castFilter = hardShadow(pose.shadowPx, rotation);
  return {
    translate: x === 0 && y === 0 ? null : `${x}px ${y}px`,
    scale: scaleX === 1 && scaleY === 1 ? null : `${scaleX} ${scaleY}`,
    filter: pose.white ? `${WHITE_OUT} ${castFilter}` : castFilter,
  };
}
