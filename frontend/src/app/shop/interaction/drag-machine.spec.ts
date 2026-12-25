import {
  catalogDocument,
  catalogItem,
  instanceId,
  realCatalog,
} from '../../../testing/catalog-fixture';
import {
  CHAOS_BAGS,
  CHAOS_ITEMS,
  CHAOS_OFFERS,
  chaosRun,
  storageOf,
  type RunDocumentPatch,
} from '../../../testing/run-fixture';
import { parseCatalog, type GameCatalog } from '../../catalog/catalog-parser';
import type { GridPoint } from '../../grid-geometry/polyomino';
import type { ServerChange } from '../run-store';
import {
  BAG_MODE,
  IDLE,
  afterServerChange,
  gripOn,
  transition,
  type Board,
  type DragEvent,
  type DragState,
  type Transition,
} from './drag-machine';

function boardOf(patch: RunDocumentPatch = {}, catalog: GameCatalog = realCatalog): Board {
  return { run: chaosRun(patch), catalog };
}

function play(board: Board, events: readonly DragEvent[], from: DragState = IDLE): Transition {
  return events.reduce<Transition>((last, event) => transition(last.state, event, board), {
    state: from,
  });
}

const grabCell = (x: number, y: number): DragEvent => ({
  type: 'GRAB',
  source: { from: 'GRID', cell: { x, y } },
});
const grabSlot = (slotIndex: number): DragEvent => ({
  type: 'GRAB',
  source: { from: 'SHOP', slotIndex },
});
const grabStored = (id: string): DragEvent => ({
  type: 'GRAB',
  source: { from: 'STORAGE', instanceId: instanceId(id) },
});
const moveTo = (cell: GridPoint): DragEvent => ({ type: 'MOVE', target: { zone: 'GRID', cell } });
const moveOver = (zone: 'STORAGE' | 'SELL' | 'NONE'): DragEvent => ({
  type: 'MOVE',
  target: { zone },
});
const ROTATE: DragEvent = { type: 'ROTATE' };
const RELEASE: DragEvent = { type: 'RELEASE' };
const TOGGLE: DragEvent = { type: 'TOGGLE_BAG_MODE' };

function holding(transitionResult: Transition) {
  const { state } = transitionResult;
  if (state.kind !== 'HOLDING_ITEM' && state.kind !== 'HOLDING_BAG') {
    throw new Error(`expected a held piece, got ${state.kind}`);
  }
  return state;
}

function hoverVerdict(transitionResult: Transition) {
  const { hover } = holding(transitionResult);
  if (hover.zone !== 'GRID') throw new Error(`expected a grid hover, got ${hover.zone}`);
  return { anchor: hover.anchor, verdict: hover.verdict };
}

const chaos = boardOf();

const ANSWERED: ServerChange = { kind: 'ANSWERED' };
const ROLLED_BACK: ServerChange = { kind: 'ROLLED_BACK' };

function renamed(from: string, to: string): ServerChange {
  return { kind: 'ANSWERED', renamed: { from: instanceId(from), to: instanceId(to) } };
}

const boughtOffers = [undefined, ...CHAOS_OFFERS.slice(1)];
const fishAt33 = (id: string) =>
  boardOf({
    gold: 8,
    items: [...CHAOS_ITEMS, { id, code: 'DRIED_FISH', x: 3, y: 3 }],
    offers: boughtOffers,
  });
const fishStored = (id: string) =>
  boardOf({
    gold: 8,
    storage: [{ id, code: 'DRIED_FISH' }],
    offers: boughtOffers,
  });
const pouchAt00 = (id: string) =>
  boardOf({
    gold: 7,
    bags: [...CHAOS_BAGS, { id, code: 'LEATHER_POUCH', x: 0, y: 0 }],
    offers: [...CHAOS_OFFERS.slice(0, 2), undefined, ...CHAOS_OFFERS.slice(3)],
  });
const rolledOffers = [
  { code: 'BIRD_EYE_CHILI', price: 4 },
  { code: 'POP_CAT', price: 4 },
  { code: 'BELT_POUCH', price: 3 },
  { code: 'DRIED_FISH', price: 3 },
  { code: 'MOTORBIKE_HELMET', price: 5 },
];

describe('drag machine (STATECHART 2)', () => {
  describe('Idle', () => {
    it('pointerdown on a grid item → HoldingItem from its grid origin, gripped at the pressed cell', () => {
      const held = holding(play(chaos, [grabCell(6, 3)]));
      expect(held.kind).toBe('HOLDING_ITEM');
      expect(held.held.piece.code).toBe('POP_CAT');
      expect(held.held.origin).toEqual({
        from: 'GRID',
        instanceId: 'item0001',
        anchor: { x: 6, y: 2 },
        rotation: 0,
      });
      expect(held.held.grip).toEqual({ dx: 0, dy: 1 });
      expect(held.hover).toMatchObject({
        zone: 'GRID',
        anchor: { x: 6, y: 2 },
        verdict: { kind: 'PLACE' },
      });
    });

    it('pointerdown on a storage item → HoldingItem from the Storage Box', () => {
      const board = boardOf({ storage: [{ id: 'item0003', code: 'DRIED_FISH' }] });
      const held = holding(play(board, [grabStored('item0003')]));
      expect(held.kind).toBe('HOLDING_ITEM');
      expect(held.held.origin).toEqual({ from: 'STORAGE', instanceId: 'item0003' });
    });

    it('pointerdown on a shop slot → HoldingItem of its offer at the price to pay', () => {
      const held = holding(play(chaos, [grabSlot(0)]));
      expect(held.kind).toBe('HOLDING_ITEM');
      expect(held.held.piece.code).toBe('DRIED_FISH');
      expect(held.held.origin).toEqual({ from: 'SHOP', slotIndex: 0, price: 3 });
    });

    it('pointerdown on an empty cell or an empty shop slot stays Idle', () => {
      expect(play(chaos, [grabCell(3, 3)]).state).toBe(IDLE);
      expect(
        play(boardOf({ offers: [undefined, ...CHAOS_OFFERS.slice(1)] }), [grabSlot(0)]).state,
      ).toBe(IDLE);
    });

    it('a bag does not lift outside Bag Mode', () => {
      const result = play(chaos, [grabSlot(2)]);
      expect(result.state).toBe(IDLE);
      expect(result.effect).toEqual({ kind: 'REFUSED', reason: 'BAG_MODE_REQUIRED' });
    });

    it('toggle Bag Mode → BagMode', () => {
      expect(play(chaos, [TOGGLE]).state).toBe(BAG_MODE);
    });

    it('ignores rotate and release with nothing held', () => {
      expect(play(chaos, [ROTATE, RELEASE]).state).toBe(IDLE);
    });
  });

  describe('BagMode', () => {
    it('toggle Bag Mode → Idle', () => {
      expect(play(chaos, [TOGGLE, TOGGLE]).state).toBe(IDLE);
    });

    it('pointerdown on an empty movable bag → HoldingBag', () => {
      const held = holding(play(chaos, [TOGGLE, grabCell(2, 2)]));
      expect(held.kind).toBe('HOLDING_BAG');
      expect(held.held.piece.code).toBe('STARTER_BACKPACK');
      expect(held.held.origin).toEqual({
        from: 'GRID',
        instanceId: 'bag00001',
        anchor: { x: 2, y: 2 },
        rotation: 0,
      });
    });

    it('a bag with an item on it does not lift', () => {
      const result = play(chaos, [TOGGLE, grabCell(6, 2)]);
      expect(result.state).toBe(BAG_MODE);
      expect(result.effect).toEqual({ kind: 'REFUSED', reason: 'BAG_NOT_EMPTY' });
    });

    it('a bag that is not movable does not lift', () => {
      const pinned = parseCatalog({
        ...catalogDocument,
        bags: catalogDocument.bags.map((bag) =>
          bag.code === 'STARTER_BACKPACK' ? { ...bag, movable: false } : bag,
        ),
      });
      const result = play(boardOf({}, pinned), [TOGGLE, grabCell(2, 2)]);
      expect(result.state).toBe(BAG_MODE);
      expect(result.effect).toEqual({ kind: 'REFUSED', reason: 'NOT_MOVABLE' });
    });

    it('items do not lift in Bag Mode', () => {
      const result = play(chaos, [TOGGLE, grabSlot(0)]);
      expect(result.state).toBe(BAG_MODE);
      expect(result.effect).toEqual({ kind: 'REFUSED', reason: 'ITEM_MODE_REQUIRED' });
    });

    it('pointerdown on a shop bag or a stored bag → HoldingBag', () => {
      expect(holding(play(chaos, [TOGGLE, grabSlot(2)])).held.origin).toEqual({
        from: 'SHOP',
        slotIndex: 2,
        price: 4,
      });
      const stored = boardOf({ storage: [{ id: 'bag00003', code: 'BELT_POUCH' }] });
      expect(holding(play(stored, [TOGGLE, grabStored('bag00003')])).kind).toBe('HOLDING_BAG');
    });
  });

  describe('HoldingItem: GhostEvaluate', () => {
    it('all cells on open cells with no overlap → GhostValid (PLACE)', () => {
      expect(hoverVerdict(play(chaos, [grabSlot(0), moveTo({ x: 3, y: 3 })]))).toEqual({
        anchor: { x: 3, y: 3 },
        verdict: { kind: 'PLACE' },
      });
    });

    it('overlapping exactly 1 item → GhostValid (SWAP)', () => {
      expect(hoverVerdict(play(chaos, [grabSlot(0), moveTo({ x: 6, y: 3 })])).verdict).toEqual({
        kind: 'SWAP',
        displaced: 'item0001',
      });
    });

    it('on a locked cell → GhostInvalid', () => {
      expect(hoverVerdict(play(chaos, [grabSlot(0), moveTo({ x: 0, y: 0 })])).verdict).toEqual({
        kind: 'SNAP_BACK',
        reason: 'PLACEMENT_ON_LOCKED_CELL',
      });
    });

    it('off the grid → GhostInvalid', () => {
      const result = play(chaos, [grabCell(6, 3), moveTo({ x: 6, y: 0 })]);
      expect(hoverVerdict(result)).toEqual({
        anchor: { x: 6, y: -1 },
        verdict: { kind: 'SNAP_BACK', reason: 'PLACEMENT_OUT_OF_BOUNDS' },
      });
    });

    it('overlapping 2 items → GhostInvalid', () => {
      expect(hoverVerdict(play(chaos, [grabSlot(1), moveTo({ x: 6, y: 2 })])).verdict).toEqual({
        kind: 'SNAP_BACK',
        reason: 'PLACEMENT_OVERLAPS_MULTIPLE',
      });
    });

    it('excludes the held grid item from its own overlap check', () => {
      expect(hoverVerdict(play(chaos, [grabCell(6, 2), moveTo({ x: 6, y: 3 })]))).toEqual({
        anchor: { x: 6, y: 3 },
        verdict: { kind: 'SNAP_BACK', reason: 'PLACEMENT_ON_LOCKED_CELL' },
      });
      expect(hoverVerdict(play(chaos, [grabCell(6, 2), moveTo({ x: 6, y: 2 })])).verdict).toEqual({
        kind: 'PLACE',
      });
    });

    it('R / right-click rotates 90° clockwise about the gripped cell and re-evaluates', () => {
      const invalid = play(chaos, [grabSlot(4), moveTo({ x: 5, y: 4 })]);
      expect(hoverVerdict(invalid).verdict).toEqual({
        kind: 'SNAP_BACK',
        reason: 'PLACEMENT_ON_LOCKED_CELL',
      });
      const rotated = transition(invalid.state, ROTATE, chaos);
      expect(holding(rotated).held.rotation).toBe(90);
      expect(holding(rotated).held.grip).toEqual({ dx: 1, dy: 0 });
      expect(hoverVerdict(rotated)).toEqual({ anchor: { x: 4, y: 4 }, verdict: { kind: 'PLACE' } });
    });

    it('grips only a cell of the piece as it is rotated', () => {
      const popCat = catalogItem('POP_CAT');
      expect(gripOn(popCat, 90, { dx: 1, dy: 0 })).toEqual({ dx: 1, dy: 0 });
      expect(() => gripOn(popCat, 0, { dx: 1, dy: 0 })).toThrow(
        'POP_CAT at 0° has no cell 1,0 to grip',
      );
    });

    it('4 rotations restore the rotation and grip', () => {
      const start = holding(play(chaos, [grabCell(6, 3)]));
      const turned = holding(play(chaos, [ROTATE, ROTATE, ROTATE, ROTATE], start));
      expect(turned.held.rotation).toBe(0);
      expect(turned.held.grip).toEqual(start.held.grip);
    });

    it('ignores Bag Mode toggles and a second grab while holding', () => {
      const start = play(chaos, [grabSlot(0)]);
      expect(play(chaos, [TOGGLE, grabSlot(3)], start.state).state).toBe(start.state);
    });
  });

  describe('HoldingItem: release', () => {
    it('Placed: a shop item on a GhostValid with no overlap is bought onto the grid → Idle', () => {
      expect(play(chaos, [grabSlot(0), moveTo({ x: 3, y: 3 }), RELEASE])).toEqual({
        state: IDLE,
        effect: {
          kind: 'PLACED',
          command: {
            kind: 'BUY',
            body: {
              slotIndex: 0,
              destination: { type: 'GRID', anchor: { x: 3, y: 3 }, rotation: 0 },
            },
          },
        },
      });
    });

    it('Placed: a grid item moves with its new anchor and rotation → Idle', () => {
      expect(play(chaos, [grabCell(7, 2), ROTATE, moveTo({ x: 3, y: 2 }), RELEASE])).toEqual({
        state: IDLE,
        effect: {
          kind: 'PLACED',
          command: {
            kind: 'PLACE_ITEM',
            body: { itemInstanceId: 'item0002', anchor: { x: 2, y: 2 }, rotation: 90 },
          },
        },
      });
    });

    it('Placed back on its own origin sends no mutation', () => {
      expect(play(chaos, [grabCell(7, 2), RELEASE])).toEqual({
        state: IDLE,
        effect: { kind: 'PLACED' },
      });
    });

    it('AutoSwap: overlapping exactly 1 item → the displaced item is now held from the Storage Box', () => {
      const result = play(chaos, [grabSlot(0), moveTo({ x: 6, y: 2 }), RELEASE]);
      expect(result.effect).toEqual({
        kind: 'AUTO_SWAP',
        command: {
          kind: 'BUY',
          body: {
            slotIndex: 0,
            destination: { type: 'GRID', anchor: { x: 6, y: 2 }, rotation: 0 },
          },
        },
      });
      const held = holding(result);
      expect(held.kind).toBe('HOLDING_ITEM');
      expect(held.held.piece.code).toBe('POP_CAT');
      expect(held.held.origin).toEqual({ from: 'STORAGE', instanceId: 'item0001' });
      expect(held.hover).toEqual({ zone: 'NONE' });
    });

    it('AutoSwap from the Storage Box is allowed with 12 stored entries', () => {
      const full = boardOf({ storage: [...storageOf(11), { id: 'item0003', code: 'DRIED_FISH' }] });
      expect(
        play(full, [grabStored('item0003'), moveTo({ x: 6, y: 2 }), RELEASE]).effect?.kind,
      ).toBe('AUTO_SWAP');
    });

    it('AutoSwap that would leave 13 stored entries snaps back instead', () => {
      const full = boardOf({ storage: storageOf(12) });
      expect(play(full, [grabSlot(0), moveTo({ x: 6, y: 2 }), RELEASE])).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'STORAGE_FULL' },
      });
    });

    it('SnapBack: a GhostInvalid returns the item to its origin and spends no gold → Idle', () => {
      expect(play(chaos, [grabSlot(1), moveTo({ x: 6, y: 2 }), RELEASE])).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'PLACEMENT_OVERLAPS_MULTIPLE' },
      });
    });

    it('SnapBack: a shop item the run cannot afford', () => {
      expect(
        play(boardOf({ gold: 2 }), [grabSlot(0), moveTo({ x: 3, y: 3 }), RELEASE]).effect,
      ).toEqual({
        kind: 'SNAP_BACK',
        reason: 'NOT_ENOUGH_GOLD',
      });
    });

    it('SnapBack: released outside every drop zone', () => {
      expect(play(chaos, [grabCell(7, 2), moveOver('NONE'), RELEASE])).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'NO_DROP_ZONE' },
      });
    });

    it('Sold: an owned item released over the Sell zone → Idle', () => {
      expect(play(chaos, [grabCell(7, 2), moveOver('SELL'), RELEASE])).toEqual({
        state: IDLE,
        effect: { kind: 'SOLD', command: { kind: 'SELL', body: { instanceId: 'item0002' } } },
      });
    });

    it('a shop item over the Sell zone snaps back: it is not owned yet', () => {
      expect(play(chaos, [grabSlot(0), moveOver('SELL'), RELEASE]).effect).toEqual({
        kind: 'SNAP_BACK',
        reason: 'NOT_OWNED',
      });
    });

    it('Stored: a grid item released over a Storage Box that is not full → Idle', () => {
      expect(play(chaos, [grabCell(7, 2), moveOver('STORAGE'), RELEASE])).toEqual({
        state: IDLE,
        effect: {
          kind: 'STORED',
          command: { kind: 'STORE_ITEM', body: { itemInstanceId: 'item0002' } },
        },
      });
    });

    it('Stored: a shop item released over the Storage Box is bought into it', () => {
      expect(play(chaos, [grabSlot(0), moveOver('STORAGE'), RELEASE]).effect).toEqual({
        kind: 'STORED',
        command: { kind: 'BUY', body: { slotIndex: 0, destination: { type: 'STORAGE' } } },
      });
    });

    it('a stored item released over the Storage Box stays there without a mutation', () => {
      const board = boardOf({ storage: [{ id: 'item0003', code: 'DRIED_FISH' }] });
      expect(play(board, [grabStored('item0003'), moveOver('STORAGE'), RELEASE]).effect).toEqual({
        kind: 'STORED',
      });
    });

    it('a full Storage Box snaps back', () => {
      expect(
        play(boardOf({ storage: storageOf(12) }), [grabCell(7, 2), moveOver('STORAGE'), RELEASE])
          .effect,
      ).toEqual({
        kind: 'SNAP_BACK',
        reason: 'STORAGE_FULL',
      });
    });
  });

  describe('HoldingBag', () => {
    it('pointerup on a valid ghost places the moved and rotated bag → BagMode', () => {
      const result = play(chaos, [TOGGLE, grabCell(2, 2), ROTATE, moveTo({ x: 4, y: 1 }), RELEASE]);
      expect(result).toEqual({
        state: BAG_MODE,
        effect: {
          kind: 'PLACED',
          command: {
            kind: 'PLACE_BAG',
            body: { bagInstanceId: 'bag00001', anchor: { x: 2, y: 1 }, rotation: 90 },
          },
        },
      });
    });

    it('pointerup over another bag snaps back → BagMode', () => {
      expect(play(chaos, [TOGGLE, grabCell(2, 2), moveTo({ x: 4, y: 2 }), RELEASE])).toEqual({
        state: BAG_MODE,
        effect: { kind: 'SNAP_BACK', reason: 'PLACEMENT_OVERLAPS_BAG' },
      });
    });

    it('pointerup off the grid snaps back → BagMode', () => {
      expect(play(chaos, [TOGGLE, grabCell(2, 2), moveTo({ x: 0, y: 5 }), RELEASE]).effect).toEqual(
        {
          kind: 'SNAP_BACK',
          reason: 'PLACEMENT_OUT_OF_BOUNDS',
        },
      );
    });

    it('a bag with sellable false never reaches Sold', () => {
      expect(play(chaos, [TOGGLE, grabCell(2, 2), moveOver('SELL'), RELEASE])).toEqual({
        state: BAG_MODE,
        effect: { kind: 'SNAP_BACK', reason: 'NOT_SELLABLE' },
      });
    });

    it('an empty sellable bag released over the Sell zone is sold', () => {
      const board = boardOf({
        bags: [...CHAOS_BAGS, { id: 'bag00003', code: 'LEATHER_POUCH', x: 0, y: 0 }],
      });
      expect(play(board, [TOGGLE, grabCell(1, 1), moveOver('SELL'), RELEASE]).effect).toEqual({
        kind: 'SOLD',
        command: { kind: 'SELL', body: { instanceId: 'bag00003' } },
      });
    });

    it('a grid bag never goes into the Storage Box', () => {
      expect(play(chaos, [TOGGLE, grabCell(2, 2), moveOver('STORAGE'), RELEASE]).effect).toEqual({
        kind: 'SNAP_BACK',
        reason: 'BAG_STAYS_ON_GRID',
      });
    });

    it('a shop bag is bought onto the grid or into the Storage Box', () => {
      expect(play(chaos, [TOGGLE, grabSlot(2), moveTo({ x: 0, y: 0 }), RELEASE]).effect).toEqual({
        kind: 'PLACED',
        command: {
          kind: 'BUY',
          body: {
            slotIndex: 2,
            destination: { type: 'GRID', anchor: { x: 0, y: 0 }, rotation: 0 },
          },
        },
      });
      expect(play(chaos, [TOGGLE, grabSlot(2), moveOver('STORAGE'), RELEASE]).effect).toEqual({
        kind: 'STORED',
        command: { kind: 'BUY', body: { slotIndex: 2, destination: { type: 'STORAGE' } } },
      });
    });

    it('a stored bag is placed from the Storage Box', () => {
      const board = boardOf({ storage: [{ id: 'bag00003', code: 'BELT_POUCH' }] });
      expect(
        play(board, [TOGGLE, grabStored('bag00003'), moveTo({ x: 0, y: 0 }), RELEASE]).effect,
      ).toEqual({
        kind: 'PLACED',
        command: {
          kind: 'PLACE_BAG',
          body: { bagInstanceId: 'bag00003', anchor: { x: 0, y: 0 }, rotation: 0 },
        },
      });
    });
  });

  describe('server state changes under a held piece', () => {
    it('a buy reply renaming the held grid item keeps it held under the server id', () => {
      const held = play(fishAt33('prov0001'), [grabCell(3, 3)]);
      const answered = fishAt33('fish0001');
      const kept = afterServerChange(
        held.state,
        renamed('prov0001', 'fish0001'),
        fishAt33('prov0001'),
        answered,
      );
      expect(kept.effect).toBeUndefined();
      expect(holding(kept).held.origin).toEqual({
        from: 'GRID',
        instanceId: 'fish0001',
        anchor: { x: 3, y: 3 },
        rotation: 0,
      });
      expect(play(answered, [moveTo({ x: 4, y: 4 }), RELEASE], kept.state).effect).toEqual({
        kind: 'PLACED',
        command: {
          kind: 'PLACE_ITEM',
          body: { itemInstanceId: 'fish0001', anchor: { x: 4, y: 4 }, rotation: 0 },
        },
      });
    });

    it('a buy reply renaming the held stored item keeps it held under the server id', () => {
      const held = play(fishStored('prov0001'), [grabStored('prov0001')]);
      const answered = fishStored('fish0001');
      const kept = afterServerChange(
        held.state,
        renamed('prov0001', 'fish0001'),
        fishStored('prov0001'),
        answered,
      );
      expect(holding(kept).held.origin).toEqual({ from: 'STORAGE', instanceId: 'fish0001' });
      expect(play(answered, [moveOver('SELL'), RELEASE], kept.state).effect).toEqual({
        kind: 'SOLD',
        command: { kind: 'SELL', body: { instanceId: 'fish0001' } },
      });
    });

    it('a buy reply renaming the held bag keeps it held under the server id', () => {
      const held = play(pouchAt00('prov0001'), [TOGGLE, grabCell(0, 0)]);
      const kept = afterServerChange(
        held.state,
        renamed('prov0001', 'bag00003'),
        pouchAt00('prov0001'),
        pouchAt00('bag00003'),
      );
      expect(kept.effect).toBeUndefined();
      expect(holding(kept)).toMatchObject({
        kind: 'HOLDING_BAG',
        held: { origin: { from: 'GRID', instanceId: 'bag00003' } },
      });
    });

    it('a reply that renames another piece or nothing leaves the hold as it was', () => {
      const held = play(chaos, [grabCell(6, 3)]);
      expect(afterServerChange(held.state, ANSWERED, chaos, chaos)).toEqual({ state: held.state });
      expect(
        afterServerChange(
          held.state,
          renamed('prov0001', 'fish0001'),
          fishAt33('prov0001'),
          fishAt33('fish0001'),
        ),
      ).toEqual({ state: held.state });
    });

    it('SnapBack: a Roll reply changing the held shop offer, with no request sent', () => {
      const held = play(chaos, [grabSlot(0), moveTo({ x: 3, y: 3 })]);
      const rolled = boardOf({ gold: 9, offers: rolledOffers });
      expect(afterServerChange(held.state, ANSWERED, boardOf({ gold: 9 }), rolled)).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'OFFER_CHANGED' },
      });
    });

    it('SnapBack: a reply emptying the held shop slot, with no request sent', () => {
      const held = play(chaos, [grabSlot(0)]);
      expect(afterServerChange(held.state, ANSWERED, chaos, fishStored('fish0001'))).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'OFFER_CHANGED' },
      });
    });

    it('a Roll reply that keeps the held slot offer (reserved) keeps the hold', () => {
      const reserved = boardOf({
        offers: [{ ...CHAOS_OFFERS[0], reserved: true }, ...CHAOS_OFFERS.slice(1)],
      });
      const rolled = boardOf({
        gold: 9,
        offers: [{ ...CHAOS_OFFERS[0], reserved: true }, ...rolledOffers.slice(1)],
      });
      const held = play(reserved, [grabSlot(0)]);
      expect(afterServerChange(held.state, ANSWERED, reserved, rolled)).toEqual({
        state: held.state,
      });
    });

    it('BagSnapBack: a Roll reply changing the held shop bag offer, with no request sent', () => {
      const held = play(chaos, [TOGGLE, grabSlot(2)]);
      const rolled = boardOf({ gold: 9, offers: rolledOffers });
      expect(afterServerChange(held.state, ANSWERED, chaos, rolled)).toEqual({
        state: BAG_MODE,
        effect: { kind: 'SNAP_BACK', reason: 'OFFER_CHANGED' },
      });
    });

    it('SnapBack: a rollback removing the held item the server never had', () => {
      const held = play(fishAt33('prov0001'), [grabCell(3, 3)]);
      expect(afterServerChange(held.state, ROLLED_BACK, fishAt33('prov0001'), chaos)).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'ROLLED_BACK' },
      });
    });

    it('SnapBack: a rollback returning the held grid item to its server cell', () => {
      const moved = boardOf({
        items: [CHAOS_ITEMS[0], { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 4, y: 3 }],
      });
      const held = play(moved, [grabCell(4, 3)]);
      expect(afterServerChange(held.state, ROLLED_BACK, moved, chaos)).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'ROLLED_BACK' },
      });
    });

    it('SnapBack: a rollback taking the held item out of the Storage Box', () => {
      const swapped = boardOf({
        items: [{ id: 'prov0001', code: 'DRIED_FISH', x: 6, y: 2 }, CHAOS_ITEMS[1]],
        storage: [{ id: 'item0001', code: 'POP_CAT' }],
      });
      const held = play(swapped, [grabStored('item0001')]);
      expect(afterServerChange(held.state, ROLLED_BACK, swapped, chaos)).toEqual({
        state: IDLE,
        effect: { kind: 'SNAP_BACK', reason: 'ROLLED_BACK' },
      });
    });

    it('a rollback that leaves the held item at its origin keeps the hold', () => {
      const held = play(chaos, [grabCell(6, 3)]);
      expect(afterServerChange(held.state, ROLLED_BACK, boardOf({ gold: 9 }), chaos)).toEqual({
        state: held.state,
      });
    });

    it('BagSnapBack: a rollback removing the held bag the server never had', () => {
      const held = play(pouchAt00('prov0001'), [TOGGLE, grabCell(0, 0)]);
      expect(afterServerChange(held.state, ROLLED_BACK, pouchAt00('prov0001'), chaos)).toEqual({
        state: BAG_MODE,
        effect: { kind: 'SNAP_BACK', reason: 'ROLLED_BACK' },
      });
    });

    it('Idle and BagMode ignore server state changes', () => {
      expect(afterServerChange(IDLE, ROLLED_BACK, chaos, chaos)).toEqual({ state: IDLE });
      expect(afterServerChange(BAG_MODE, ANSWERED, chaos, chaos)).toEqual({ state: BAG_MODE });
    });
  });
});
