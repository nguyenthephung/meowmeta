import type { Brand, InstanceId } from '../../api/contract';
import type { RunCommand, ShopSlotIndex } from '../../api/run-command';
import { STORAGE_CAPACITY } from '../../api/contract-limits';
import type { Backpack } from '../../api/run-state';
import type { BagDef, CatalogPiece, ItemDef } from '../../catalog/catalog-parser';
import {
  cellKey,
  classifyBagDrop,
  classifyDrop,
  isBagEmpty,
  type BagDropVerdict,
  type BagSnapBackReason,
  type DropVerdict,
  type SnapBackReason as PlacementSnapBackReason,
} from '../../grid-geometry/placement';
import {
  anchorOf,
  carryAttached,
  clockwise,
  placeShape,
  rotateShape,
  type GridPoint,
  type Offset,
  type Rotation,
  type Shape,
} from '../../grid-geometry/polyomino';
import {
  boardBags,
  boardItems,
  boardLayout,
  pieceDef,
  withoutInstance,
  type Board,
} from '../board';
import type { ServerChange } from '../run-store';

export type { Board };

export type HeldOrigin =
  | {
      readonly from: 'GRID';
      readonly instanceId: InstanceId;
      readonly anchor: GridPoint;
      readonly rotation: Rotation;
    }
  | { readonly from: 'STORAGE'; readonly instanceId: InstanceId }
  | { readonly from: 'SHOP'; readonly slotIndex: ShopSlotIndex; readonly price: number };

export type Grip = Brand<Offset, 'Grip'>;

export interface Held<Piece extends CatalogPiece = CatalogPiece> {
  readonly origin: HeldOrigin;
  readonly piece: Piece;
  readonly rotation: Rotation;
  readonly grip: Grip;
}

export type PointerTarget =
  | { readonly zone: 'GRID'; readonly cell: GridPoint }
  | { readonly zone: 'STORAGE' }
  | { readonly zone: 'SELL' }
  | { readonly zone: 'NONE' };

type OffGrid = Exclude<PointerTarget, { readonly zone: 'GRID' }>;

export type Hover<Verdict> =
  | {
      readonly zone: 'GRID';
      readonly cell: GridPoint;
      readonly anchor: GridPoint;
      readonly verdict: Verdict;
    }
  | OffGrid;

export type DragState =
  | { readonly kind: 'IDLE' }
  | {
      readonly kind: 'HOLDING_ITEM';
      readonly held: Held<ItemDef>;
      readonly hover: Hover<DropVerdict>;
    }
  | { readonly kind: 'BAG_MODE' }
  | {
      readonly kind: 'HOLDING_BAG';
      readonly held: Held<BagDef>;
      readonly hover: Hover<BagDropVerdict>;
    };

export type GrabSource =
  | { readonly from: 'GRID'; readonly cell: GridPoint }
  | { readonly from: 'STORAGE'; readonly instanceId: InstanceId }
  | { readonly from: 'SHOP'; readonly slotIndex: ShopSlotIndex };

export type DragEvent =
  | { readonly type: 'GRAB'; readonly source: GrabSource }
  | { readonly type: 'TOGGLE_BAG_MODE' }
  | { readonly type: 'MOVE'; readonly target: PointerTarget }
  | { readonly type: 'ROTATE' }
  | { readonly type: 'RELEASE' };

export type SnapBackReason =
  | PlacementSnapBackReason
  | BagSnapBackReason
  | 'STORAGE_FULL'
  | 'NOT_ENOUGH_GOLD'
  | 'NOT_SELLABLE'
  | 'NOT_OWNED'
  | 'NO_DROP_ZONE'
  | 'BAG_STAYS_ON_GRID'
  | 'OFFER_CHANGED';

export type LiftRefusal =
  'BAG_NOT_EMPTY' | 'NOT_MOVABLE' | 'BAG_MODE_REQUIRED' | 'ITEM_MODE_REQUIRED';

export type DragEffect =
  | { readonly kind: 'PLACED'; readonly command?: RunCommand }
  | { readonly kind: 'AUTO_SWAP'; readonly command: RunCommand }
  | { readonly kind: 'SOLD'; readonly command: RunCommand }
  | { readonly kind: 'STORED'; readonly command?: RunCommand }
  | { readonly kind: 'SNAP_BACK'; readonly reason: SnapBackReason }
  | { readonly kind: 'ROLLED_BACK' }
  | { readonly kind: 'REFUSED'; readonly reason: LiftRefusal };

type LostOrigin = Extract<DragEffect, { readonly kind: 'SNAP_BACK' | 'ROLLED_BACK' }>;

export interface Transition {
  readonly state: DragState;
  readonly effect?: DragEffect;
}

type Resting = Extract<DragState, { readonly kind: 'IDLE' | 'BAG_MODE' }>;
type Holding = Exclude<DragState, Resting>;

export function isHolding(state: DragState): state is Holding {
  return state.kind === 'HOLDING_ITEM' || state.kind === 'HOLDING_BAG';
}

export const IDLE: Resting = { kind: 'IDLE' };
export const BAG_MODE: Resting = { kind: 'BAG_MODE' };

function isCellOf(shape: Shape, cell: Offset): cell is Grip {
  return shape.some(({ dx, dy }) => dx === cell.dx && dy === cell.dy);
}

export function gripOn(piece: CatalogPiece, rotation: Rotation, cell: Offset): Grip {
  if (!isCellOf(rotateShape(piece.cells, rotation), cell)) {
    throw new Error(`${piece.code} at ${rotation}° has no cell ${cell.dx},${cell.dy} to grip`);
  }
  return cell;
}

function centreCell(shape: Shape): Offset {
  const dx = Math.floor(Math.max(...shape.map((cell) => cell.dx)) / 2);
  const dy = Math.floor(Math.max(...shape.map((cell) => cell.dy)) / 2);
  return shape.find((cell) => cell.dx === dx && cell.dy === dy) ?? shape[0];
}

function gripAt(
  placement: { cells: Shape; rotation: Rotation; anchor: GridPoint },
  cell: GridPoint,
): Offset {
  const anchor = anchorOf(rotateShape(placement.cells, placement.rotation));
  return {
    dx: cell.x - (placement.anchor.x - anchor.dx),
    dy: cell.y - (placement.anchor.y - anchor.dy),
  };
}

function covers(
  placement: { cells: Shape; rotation: Rotation; anchor: GridPoint },
  cell: GridPoint,
): boolean {
  return placeShape(placement).some((own) => cellKey(own) === cellKey(cell));
}

function anchorUnder(held: Held, cell: GridPoint): GridPoint {
  const anchor = anchorOf(rotateShape(held.piece.cells, held.rotation));
  return { x: cell.x - held.grip.dx + anchor.dx, y: cell.y - held.grip.dy + anchor.dy };
}

function heldPlacement(held: Held, anchor: GridPoint) {
  return { cells: held.piece.cells, rotation: held.rotation, anchor };
}

function backpackWithoutHeld(board: Board, held: Held): Backpack {
  return held.origin.from === 'SHOP'
    ? board.run.backpack
    : withoutInstance(board.run.backpack, held.origin.instanceId);
}

function itemHover(held: Held<ItemDef>, target: PointerTarget, board: Board): Hover<DropVerdict> {
  if (target.zone !== 'GRID') return target;
  const anchor = anchorUnder(held, target.cell);
  const layout = boardLayout(backpackWithoutHeld(board, held), board.catalog);
  return {
    zone: 'GRID',
    cell: target.cell,
    anchor,
    verdict: classifyDrop(layout, heldPlacement(held, anchor)),
  };
}

function bagHover(held: Held<BagDef>, target: PointerTarget, board: Board): Hover<BagDropVerdict> {
  if (target.zone !== 'GRID') return target;
  const anchor = anchorUnder(held, target.cell);
  const otherBags = boardBags(backpackWithoutHeld(board, held), board.catalog);
  return {
    zone: 'GRID',
    cell: target.cell,
    anchor,
    verdict: classifyBagDrop(otherBags, heldPlacement(held, anchor)),
  };
}

function targetOf<Verdict>(hover: Hover<Verdict>): PointerTarget {
  return hover.zone === 'GRID' ? { zone: 'GRID', cell: hover.cell } : hover;
}

function rotated<Piece extends CatalogPiece>(held: Held<Piece>): Held<Piece> {
  const shape = rotateShape(held.piece.cells, held.rotation);
  const rotation = clockwise(held.rotation);
  return {
    ...held,
    rotation,
    grip: gripOn(held.piece, rotation, carryAttached(shape, held.grip, 90)),
  };
}

function liftFrom(source: GrabSource, board: Board, resting: Resting): Held | undefined {
  const { run, catalog } = board;
  switch (source.from) {
    case 'GRID': {
      const found =
        resting === IDLE
          ? boardItems(run.backpack, catalog).find((item) => covers(item, source.cell))
          : boardBags(run.backpack, catalog).find((bag) => covers(bag, source.cell));
      if (found === undefined) return undefined;
      const { id, def, anchor, rotation } = found;
      return {
        origin: { from: 'GRID', instanceId: id, anchor, rotation },
        piece: def,
        rotation,
        grip: gripOn(def, rotation, gripAt(found, source.cell)),
      };
    }
    case 'STORAGE': {
      const entry = run.backpack.storage.find((stored) => stored.instanceId === source.instanceId);
      if (entry === undefined) return undefined;
      const piece = pieceDef(catalog, entry.itemCode);
      return {
        origin: { from: 'STORAGE', instanceId: entry.instanceId },
        piece,
        rotation: 0,
        grip: gripOn(piece, 0, centreCell(piece.cells)),
      };
    }
    case 'SHOP': {
      const offer = run.shop.slots[source.slotIndex]?.offer;
      if (offer === undefined) return undefined;
      const piece = pieceDef(catalog, offer.itemCode);
      return {
        origin: { from: 'SHOP', slotIndex: source.slotIndex, price: offer.price },
        piece,
        rotation: 0,
        grip: gripOn(piece, 0, centreCell(piece.cells)),
      };
    }
  }
}

function liftRefusal(held: Held, board: Board, resting: Resting): LiftRefusal | undefined {
  const { piece, origin } = held;
  if (resting === IDLE) return piece.kind === 'BAG' ? 'BAG_MODE_REQUIRED' : undefined;
  if (piece.kind === 'ITEM') return 'ITEM_MODE_REQUIRED';
  if (!piece.movable) return 'NOT_MOVABLE';
  const layout = boardLayout(board.run.backpack, board.catalog);
  return origin.from === 'GRID' && !isBagEmpty(layout, heldPlacement(held, origin.anchor))
    ? 'BAG_NOT_EMPTY'
    : undefined;
}

function initialTarget(source: GrabSource): PointerTarget {
  switch (source.from) {
    case 'GRID':
      return { zone: 'GRID', cell: source.cell };
    case 'STORAGE':
      return { zone: 'STORAGE' };
    case 'SHOP':
      return { zone: 'NONE' };
  }
}

function grab(source: GrabSource, board: Board, resting: Resting): Transition {
  const held = liftFrom(source, board, resting);
  if (held === undefined) return { state: resting };
  const refusal = liftRefusal(held, board, resting);
  if (refusal !== undefined)
    return { state: resting, effect: { kind: 'REFUSED', reason: refusal } };
  const { origin, piece, rotation, grip } = held;
  const target = initialTarget(source);
  if (piece.kind === 'ITEM') {
    const heldItem: Held<ItemDef> = { origin, piece, rotation, grip };
    return {
      state: { kind: 'HOLDING_ITEM', held: heldItem, hover: itemHover(heldItem, target, board) },
    };
  }
  const heldBag: Held<BagDef> = { origin, piece, rotation, grip };
  return { state: { kind: 'HOLDING_BAG', held: heldBag, hover: bagHover(heldBag, target, board) } };
}

function snapBack(state: Resting, reason: SnapBackReason): Transition {
  return { state, effect: { kind: 'SNAP_BACK', reason } };
}

function isUnaffordable(held: Held, board: Board): boolean {
  return held.origin.from === 'SHOP' && held.origin.price > board.run.gold;
}

function isAtOrigin(held: Held, anchor: GridPoint): boolean {
  const { origin } = held;
  return (
    origin.from === 'GRID' &&
    origin.rotation === held.rotation &&
    origin.anchor.x === anchor.x &&
    origin.anchor.y === anchor.y
  );
}

function storageAfter(board: Board, held: Held, added: number): number {
  return board.run.backpack.storage.length + added - (held.origin.from === 'STORAGE' ? 1 : 0);
}

export function storageRefusal(
  held: Held,
  board: Board,
): 'BAG_STAYS_ON_GRID' | 'STORAGE_FULL' | undefined {
  if (held.piece.kind === 'BAG' && held.origin.from === 'GRID') return 'BAG_STAYS_ON_GRID';
  return storageAfter(board, held, 1) > STORAGE_CAPACITY ? 'STORAGE_FULL' : undefined;
}

function placeCommand(held: Held, anchor: GridPoint): RunCommand {
  const { origin, piece, rotation } = held;
  if (origin.from === 'SHOP') {
    return {
      kind: 'BUY',
      body: { slotIndex: origin.slotIndex, destination: { type: 'GRID', anchor, rotation } },
    };
  }
  const { instanceId } = origin;
  return piece.kind === 'ITEM'
    ? { kind: 'PLACE_ITEM', body: { itemInstanceId: instanceId, anchor, rotation } }
    : { kind: 'PLACE_BAG', body: { bagInstanceId: instanceId, anchor, rotation } };
}

function sell(held: Held, state: Resting): Transition {
  const { origin, piece } = held;
  if (origin.from === 'SHOP') return snapBack(state, 'NOT_OWNED');
  if (piece.kind === 'BAG' && !piece.sellable) return snapBack(state, 'NOT_SELLABLE');
  return {
    state,
    effect: { kind: 'SOLD', command: { kind: 'SELL', body: { instanceId: origin.instanceId } } },
  };
}

function buyIntoStorage(
  held: Held,
  board: Board,
  state: Resting,
  slotIndex: ShopSlotIndex,
): Transition {
  if (isUnaffordable(held, board)) return snapBack(state, 'NOT_ENOUGH_GOLD');
  if (storageAfter(board, held, 1) > STORAGE_CAPACITY) return snapBack(state, 'STORAGE_FULL');
  return {
    state,
    effect: {
      kind: 'STORED',
      command: { kind: 'BUY', body: { slotIndex, destination: { type: 'STORAGE' } } },
    },
  };
}

function storeItem(held: Held<ItemDef>, board: Board): Transition {
  const { origin } = held;
  switch (origin.from) {
    case 'STORAGE':
      return { state: IDLE, effect: { kind: 'STORED' } };
    case 'SHOP':
      return buyIntoStorage(held, board, IDLE, origin.slotIndex);
    case 'GRID':
      return storageAfter(board, held, 1) > STORAGE_CAPACITY
        ? snapBack(IDLE, 'STORAGE_FULL')
        : {
            state: IDLE,
            effect: {
              kind: 'STORED',
              command: { kind: 'STORE_ITEM', body: { itemInstanceId: origin.instanceId } },
            },
          };
  }
}

function storeBag(held: Held<BagDef>, board: Board): Transition {
  const { origin } = held;
  switch (origin.from) {
    case 'STORAGE':
      return { state: BAG_MODE, effect: { kind: 'STORED' } };
    case 'SHOP':
      return buyIntoStorage(held, board, BAG_MODE, origin.slotIndex);
    case 'GRID':
      return snapBack(BAG_MODE, 'BAG_STAYS_ON_GRID');
  }
}

function autoSwap(
  held: Held<ItemDef>,
  board: Board,
  anchor: GridPoint,
  displacedId: InstanceId,
): Transition {
  if (storageAfter(board, held, 1) > STORAGE_CAPACITY) return snapBack(IDLE, 'STORAGE_FULL');
  const displaced = boardItems(board.run.backpack, board.catalog).find(
    (item) => item.id === displacedId,
  );
  if (displaced === undefined)
    throw new Error(`auto-swap displaced ${displacedId}, which is not on the grid`);
  const { def, rotation } = displaced;
  const nowHeld: Held<ItemDef> = {
    origin: { from: 'STORAGE', instanceId: displaced.id },
    piece: def,
    rotation,
    grip: gripOn(def, rotation, centreCell(rotateShape(def.cells, rotation))),
  };
  return {
    state: { kind: 'HOLDING_ITEM', held: nowHeld, hover: { zone: 'NONE' } },
    effect: { kind: 'AUTO_SWAP', command: placeCommand(held, anchor) },
  };
}

function releaseItem(
  state: Extract<DragState, { kind: 'HOLDING_ITEM' }>,
  board: Board,
): Transition {
  const { held } = state;
  const hover = itemHover(held, targetOf(state.hover), board);
  switch (hover.zone) {
    case 'GRID': {
      const { verdict, anchor } = hover;
      if (verdict.kind === 'SNAP_BACK') return snapBack(IDLE, verdict.reason);
      if (isUnaffordable(held, board)) return snapBack(IDLE, 'NOT_ENOUGH_GOLD');
      if (verdict.kind === 'SWAP') return autoSwap(held, board, anchor, verdict.displaced);
      return {
        state: IDLE,
        effect: isAtOrigin(held, anchor)
          ? { kind: 'PLACED' }
          : { kind: 'PLACED', command: placeCommand(held, anchor) },
      };
    }
    case 'SELL':
      return sell(held, IDLE);
    case 'STORAGE':
      return storeItem(held, board);
    case 'NONE':
      return snapBack(IDLE, 'NO_DROP_ZONE');
  }
}

function releaseBag(state: Extract<DragState, { kind: 'HOLDING_BAG' }>, board: Board): Transition {
  const { held } = state;
  const hover = bagHover(held, targetOf(state.hover), board);
  switch (hover.zone) {
    case 'GRID': {
      const { verdict, anchor } = hover;
      if (verdict.kind === 'SNAP_BACK') return snapBack(BAG_MODE, verdict.reason);
      if (isUnaffordable(held, board)) return snapBack(BAG_MODE, 'NOT_ENOUGH_GOLD');
      return {
        state: BAG_MODE,
        effect: isAtOrigin(held, anchor)
          ? { kind: 'PLACED' }
          : { kind: 'PLACED', command: placeCommand(held, anchor) },
      };
    }
    case 'SELL':
      return sell(held, BAG_MODE);
    case 'STORAGE':
      return storeBag(held, board);
    case 'NONE':
      return snapBack(BAG_MODE, 'NO_DROP_ZONE');
  }
}

function whileHoldingItem(
  state: Extract<DragState, { kind: 'HOLDING_ITEM' }>,
  event: DragEvent,
  board: Board,
): Transition {
  switch (event.type) {
    case 'MOVE':
      return { state: { ...state, hover: itemHover(state.held, event.target, board) } };
    case 'ROTATE': {
      const held = rotated(state.held);
      return {
        state: { kind: 'HOLDING_ITEM', held, hover: itemHover(held, targetOf(state.hover), board) },
      };
    }
    case 'RELEASE':
      return releaseItem(state, board);
    case 'GRAB':
    case 'TOGGLE_BAG_MODE':
      return { state };
  }
}

function whileHoldingBag(
  state: Extract<DragState, { kind: 'HOLDING_BAG' }>,
  event: DragEvent,
  board: Board,
): Transition {
  switch (event.type) {
    case 'MOVE':
      return { state: { ...state, hover: bagHover(state.held, event.target, board) } };
    case 'ROTATE': {
      const held = rotated(state.held);
      return {
        state: { kind: 'HOLDING_BAG', held, hover: bagHover(held, targetOf(state.hover), board) },
      };
    }
    case 'RELEASE':
      return releaseBag(state, board);
    case 'GRAB':
    case 'TOGGLE_BAG_MODE':
      return { state };
  }
}

export function reevaluate(drag: DragState, board: Board): DragState {
  switch (drag.kind) {
    case 'IDLE':
    case 'BAG_MODE':
      return drag;
    case 'HOLDING_ITEM':
      return { ...drag, hover: itemHover(drag.held, targetOf(drag.hover), board) };
    case 'HOLDING_BAG':
      return { ...drag, hover: bagHover(drag.held, targetOf(drag.hover), board) };
  }
}

function renamedOrigin(origin: HeldOrigin, change: ServerChange): HeldOrigin {
  if (origin.from === 'SHOP' || change.kind !== 'ANSWERED' || change.renamed === undefined) {
    return origin;
  }
  const { from, to } = change.renamed;
  return origin.instanceId === from ? { ...origin, instanceId: to } : origin;
}

function sameOffer(slotIndex: ShopSlotIndex, before: Board, after: Board): boolean {
  const was = before.run.shop.slots[slotIndex]?.offer;
  const now = after.run.shop.slots[slotIndex]?.offer;
  return (
    was !== undefined &&
    now !== undefined &&
    was.itemCode === now.itemCode &&
    was.rarity === now.rarity &&
    was.price === now.price &&
    was.onSale === now.onSale
  );
}

function isStillAt(origin: Exclude<HeldOrigin, { from: 'SHOP' }>, { run }: Board): boolean {
  const { bags, items, storage } = run.backpack;
  if (origin.from === 'STORAGE') {
    return storage.some((entry) => entry.instanceId === origin.instanceId);
  }
  const sameSpot = (anchor: GridPoint, rotation: Rotation) =>
    anchor.x === origin.anchor.x && anchor.y === origin.anchor.y && rotation === origin.rotation;
  return (
    items.some(
      (item) => item.itemInstanceId === origin.instanceId && sameSpot(item.anchor, item.rotation),
    ) ||
    bags.some(
      (bag) => bag.bagInstanceId === origin.instanceId && sameSpot(bag.anchor, bag.rotation),
    )
  );
}

function lostOrigin(
  origin: HeldOrigin,
  change: ServerChange,
  before: Board,
  after: Board,
): LostOrigin | undefined {
  if (origin.from === 'SHOP') {
    return sameOffer(origin.slotIndex, before, after)
      ? undefined
      : { kind: 'SNAP_BACK', reason: 'OFFER_CHANGED' };
  }
  return change.kind === 'ROLLED_BACK' && !isStillAt(origin, after)
    ? { kind: 'ROLLED_BACK' }
    : undefined;
}

export function afterServerChange(
  drag: DragState,
  change: ServerChange,
  before: Board,
  after: Board,
): Transition {
  if (drag.kind === 'IDLE' || drag.kind === 'BAG_MODE') return { state: drag };
  const origin = renamedOrigin(drag.held.origin, change);
  const lost = lostOrigin(origin, change, before, after);
  if (lost !== undefined)
    return { state: drag.kind === 'HOLDING_ITEM' ? IDLE : BAG_MODE, effect: lost };
  if (origin === drag.held.origin) return { state: drag };
  switch (drag.kind) {
    case 'HOLDING_ITEM':
      return { state: { ...drag, held: { ...drag.held, origin } } };
    case 'HOLDING_BAG':
      return { state: { ...drag, held: { ...drag.held, origin } } };
  }
}

export function transition(state: DragState, event: DragEvent, board: Board): Transition {
  switch (state.kind) {
    case 'IDLE':
    case 'BAG_MODE': {
      const resting = state.kind === 'IDLE' ? IDLE : BAG_MODE;
      if (event.type === 'TOGGLE_BAG_MODE') return { state: resting === IDLE ? BAG_MODE : IDLE };
      return event.type === 'GRAB' ? grab(event.source, board, resting) : { state };
    }
    case 'HOLDING_ITEM':
      return whileHoldingItem(state, event, board);
    case 'HOLDING_BAG':
      return whileHoldingBag(state, event, board);
  }
}
