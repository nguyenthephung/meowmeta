import type { ErrorCode, InstanceId } from '../api/contract';
import { isOnGrid, placeShape, type GridPoint, type Placement, type StarSlot, type Tag } from './polyomino';

export type CellKey = `${number},${number}`;

export function cellKey({ x, y }: GridPoint): CellKey {
  return `${x},${y}`;
}

export interface LayoutItem extends Placement {
  readonly id: InstanceId;
  readonly tags: readonly Tag[];
  readonly starSlots: readonly StarSlot[];
}

export interface GridLayout {
  readonly openCells: ReadonlySet<CellKey>;
  readonly items: readonly LayoutItem[];
  readonly occupants: ReadonlyMap<CellKey, LayoutItem>;
}

export type SnapBackReason = Extract<
  ErrorCode,
  'PLACEMENT_OUT_OF_BOUNDS' | 'PLACEMENT_ON_LOCKED_CELL' | 'PLACEMENT_OVERLAPS_MULTIPLE'
>;

export type DropVerdict =
  | { readonly kind: 'PLACE' }
  | { readonly kind: 'SWAP'; readonly displaced: InstanceId }
  | { readonly kind: 'SNAP_BACK'; readonly reason: SnapBackReason };

/** Bags open the cells they cover (D3); the server guarantees items sit on open cells without overlapping. */
export function buildGridLayout({
  bags,
  items,
}: {
  readonly bags: readonly Placement[];
  readonly items: readonly LayoutItem[];
}): GridLayout {
  const openCells = new Set(bags.flatMap((bag) => placeShape(bag).map(cellKey)));
  const occupants = new Map<CellKey, LayoutItem>();
  for (const item of items) {
    for (const cell of placeShape(item)) {
      occupants.set(cellKey(cell), item);
    }
  }
  return { openCells, items, occupants };
}

/** STATECHART 2 drop of a held item that is not part of `layout`, checked in the server's order. */
export function classifyDrop(layout: GridLayout, held: Placement): DropVerdict {
  const cells = placeShape(held);
  if (!cells.every(isOnGrid)) {
    return { kind: 'SNAP_BACK', reason: 'PLACEMENT_OUT_OF_BOUNDS' };
  }
  const keys = cells.map(cellKey);
  if (!keys.every((key) => layout.openCells.has(key))) {
    return { kind: 'SNAP_BACK', reason: 'PLACEMENT_ON_LOCKED_CELL' };
  }
  const covered = new Set(keys.flatMap((key) => layout.occupants.get(key)?.id ?? []));
  const [displaced, ...others] = covered;
  if (displaced === undefined) {
    return { kind: 'PLACE' };
  }
  return others.length === 0
    ? { kind: 'SWAP', displaced }
    : { kind: 'SNAP_BACK', reason: 'PLACEMENT_OVERLAPS_MULTIPLE' };
}
