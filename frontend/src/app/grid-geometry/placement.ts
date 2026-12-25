import type { ErrorCode, InstanceId } from '../api/contract';
import {
  isOnGrid,
  placeShape,
  type GridPoint,
  type Placement,
  type StarSlot,
  type Tag,
} from './polyomino';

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

export type BagSnapBackReason = Extract<
  ErrorCode,
  'PLACEMENT_OUT_OF_BOUNDS' | 'PLACEMENT_OVERLAPS_BAG'
>;

export type BagDropVerdict =
  { readonly kind: 'PLACE' } | { readonly kind: 'SNAP_BACK'; readonly reason: BagSnapBackReason };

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
    for (const key of placeShape(item).map(cellKey)) {
      const occupant = occupants.get(key);
      if (occupant !== undefined)
        throw new Error(`${item.id} overlaps ${occupant.id} at cell ${key}`);
      occupants.set(key, item);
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

/** D3 Bag Mode drop of a held bag that is not among `otherBags`, checked in the engine's order. */
export function classifyBagDrop(otherBags: readonly Placement[], held: Placement): BagDropVerdict {
  const cells = placeShape(held);
  if (!cells.every(isOnGrid)) {
    return { kind: 'SNAP_BACK', reason: 'PLACEMENT_OUT_OF_BOUNDS' };
  }
  const taken = new Set(otherBags.flatMap((bag) => placeShape(bag).map(cellKey)));
  return cells.some((cell) => taken.has(cellKey(cell)))
    ? { kind: 'SNAP_BACK', reason: 'PLACEMENT_OVERLAPS_BAG' }
    : { kind: 'PLACE' };
}

/** D3: only a bag with no item on any of its cells can be lifted in Bag Mode. */
export function isBagEmpty(layout: GridLayout, bag: Placement): boolean {
  return placeShape(bag).every((cell) => !layout.occupants.has(cellKey(cell)));
}
