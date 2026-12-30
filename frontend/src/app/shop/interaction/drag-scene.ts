import { asInstanceId } from '../../api/contract';
import { STORAGE_CAPACITY } from '../../api/contract-limits';
import type { ShopSlotIndex } from '../../api/run-command';
import type { Backpack } from '../../api/run-state';
import { sellRefund, type CatalogPiece } from '../../catalog/catalog-parser';
import { isOnGrid, placeShape, type GridPoint, type Rotation } from '../../grid-geometry/polyomino';
import type { StarPreview } from '../backpack-grid/backpack-view';
import { boardItem, withoutInstance, type Board } from '../board';
import {
  reevaluate,
  storageRefusal,
  type DragState,
  type Grip,
  type Held,
  type PointerTarget,
} from './drag-machine';

export interface Ghost {
  readonly cells: readonly GridPoint[];
  readonly valid: boolean;
}

export type StorageGhost =
  | { readonly kind: 'SLOT'; readonly slot: number; readonly valid: boolean }
  | { readonly kind: 'FULL' };

export interface FloatingPiece {
  readonly piece: CatalogPiece;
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
  readonly storageGhost?: StorageGhost;
  readonly selling?: number;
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

function storageGhostOf(shown: Backpack, held: Held, board: Board): StorageGhost {
  const slot = shown.storage.length;
  if (slot >= STORAGE_CAPACITY) return { kind: 'FULL' };
  return { kind: 'SLOT', slot, valid: storageRefusal(held, board) === undefined };
}

function heldScene(board: Board, held: Held, zone: PointerTarget['zone']): DragScene {
  const { backpack } = board.run;
  const { origin, piece, rotation, grip } = held;
  const shown = origin.from === 'SHOP' ? backpack : withoutInstance(backpack, origin.instanceId);
  const sell = sellPreview(held);
  return {
    backpack: shown,
    bagMode: piece.kind === 'BAG',
    sell,
    floating: { piece, rotation, grip },
    ...(origin.from === 'SHOP' ? { heldSlot: origin.slotIndex } : {}),
    ...(zone === 'STORAGE' ? { storageGhost: storageGhostOf(shown, held, board) } : {}),
    ...(zone === 'SELL' && sell.kind === 'REFUND' ? { selling: sell.gold } : {}),
  };
}

function ghostOf({ piece, rotation }: Held, anchor: GridPoint, valid: boolean): Ghost {
  return { cells: placeShape({ cells: piece.cells, rotation, anchor }).filter(isOnGrid), valid };
}

export function dragScene(board: Board, drag: DragState): DragScene {
  const { run } = board;
  const judged = reevaluate(drag, board);
  switch (judged.kind) {
    case 'IDLE':
    case 'BAG_MODE':
      return { backpack: run.backpack, bagMode: judged.kind === 'BAG_MODE', sell: NOT_SELLING };
    case 'HOLDING_BAG': {
      const { held, hover } = judged;
      const scene = heldScene(board, held, hover.zone);
      return hover.zone === 'GRID'
        ? { ...scene, ghost: ghostOf(held, hover.anchor, hover.verdict.kind === 'PLACE') }
        : scene;
    }
    case 'HOLDING_ITEM': {
      const { held, hover } = judged;
      const scene = heldScene(board, held, hover.zone);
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
