import { asInstanceId } from '../../api/contract';
import type { ShopSlotIndex } from '../../api/run-command';
import type { Backpack } from '../../api/run-state';
import { sellRefund, type CatalogPiece } from '../../catalog/catalog-parser';
import {
  isOnGrid,
  placeShape,
  rotateShape,
  type GridPoint,
  type Rotation,
  type Shape,
} from '../../grid-geometry/polyomino';
import type { StarPreview } from '../backpack-grid/backpack-view';
import { boardItem, withoutInstance, type Board } from '../board';
import { reevaluate, type DragState, type Grip, type Held } from './drag-machine';

/** L4 ghost: the on-grid cells the held piece would cover, green when the drop is valid, red when it snaps back. */
export interface Ghost {
  readonly cells: readonly GridPoint[];
  readonly valid: boolean;
}

/** L4 piece under the pointer, drawn from its rotated shape with the gripped cell centred on the pointer. */
export interface FloatingPiece {
  readonly piece: CatalogPiece;
  readonly cells: Shape;
  readonly rotation: Rotation;
  readonly grip: Grip;
}

export type SellPreview =
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'REFUND'; readonly gold: number }
  | { readonly kind: 'NOT_SELLABLE' }
  | { readonly kind: 'NOT_OWNED' };

export interface DragScene {
  readonly backpack: Backpack;
  readonly bagMode: boolean;
  readonly sell: SellPreview;
  readonly preview?: StarPreview;
  readonly ghost?: Ghost;
  readonly floating?: FloatingPiece;
  readonly heldSlot?: ShopSlotIndex;
}

const HELD_PREVIEW_ID = asInstanceId('heldpreview');
const NOT_SELLING: SellPreview = { kind: 'IDLE' };

function sellPreview({ origin, piece }: Held): SellPreview {
  if (origin.from === 'SHOP') return { kind: 'NOT_OWNED' };
  if (piece.kind === 'BAG' && !piece.sellable) return { kind: 'NOT_SELLABLE' };
  return { kind: 'REFUND', gold: sellRefund(piece) };
}

function withoutLinksOf(backpack: Backpack, displaced: StarPreview['displaced']): Backpack {
  if (displaced === undefined) return backpack;
  const recipeLinks = backpack.recipeLinks.filter(
    (link) => link.primaryInstanceId !== displaced && link.secondaryInstanceId !== displaced,
  );
  return { ...backpack, recipeLinks };
}

function heldScene(backpack: Backpack, held: Held): DragScene {
  const { origin, piece, rotation, grip } = held;
  return {
    backpack: origin.from === 'SHOP' ? backpack : withoutInstance(backpack, origin.instanceId),
    bagMode: piece.kind === 'BAG',
    sell: sellPreview(held),
    floating: { piece, cells: rotateShape(piece.cells, rotation), rotation, grip },
    ...(origin.from === 'SHOP' ? { heldSlot: origin.slotIndex } : {}),
  };
}

function ghostOf({ piece, rotation }: Held, anchor: GridPoint, valid: boolean): Ghost {
  return { cells: placeShape({ cells: piece.cells, rotation, anchor }).filter(isOnGrid), valid };
}

/** What every layer draws for one drag state: the held piece leaves its origin and follows the pointer. */
export function dragScene(board: Board, drag: DragState): DragScene {
  const { run } = board;
  const judged = reevaluate(drag, board);
  switch (judged.kind) {
    case 'IDLE':
    case 'BAG_MODE':
      return { backpack: run.backpack, bagMode: judged.kind === 'BAG_MODE', sell: NOT_SELLING };
    case 'HOLDING_BAG': {
      const { held, hover } = judged;
      const scene = heldScene(run.backpack, held);
      return hover.zone === 'GRID'
        ? { ...scene, ghost: ghostOf(held, hover.anchor, hover.verdict.kind === 'PLACE') }
        : scene;
    }
    case 'HOLDING_ITEM': {
      const { held, hover } = judged;
      const scene = heldScene(run.backpack, held);
      if (hover.zone !== 'GRID') return scene;
      const { anchor, verdict } = hover;
      if (verdict.kind === 'SNAP_BACK') return { ...scene, ghost: ghostOf(held, anchor, false) };
      const displaced = verdict.kind === 'SWAP' ? verdict.displaced : undefined;
      const id = held.origin.from === 'SHOP' ? HELD_PREVIEW_ID : held.origin.instanceId;
      const preview: StarPreview = {
        held: boardItem(held.piece, id, anchor, held.rotation),
        ...(displaced === undefined ? {} : { displaced }),
      };
      return {
        ...scene,
        backpack: withoutLinksOf(scene.backpack, displaced),
        ghost: ghostOf(held, anchor, true),
        preview,
      };
    }
  }
}
