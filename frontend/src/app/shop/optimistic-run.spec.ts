import { instanceId, realCatalog } from '../../testing/catalog-fixture';
import {
  CHAOS_BAGS,
  CHAOS_OFFERS,
  chaosRun,
  type RunDocumentPatch,
} from '../../testing/run-fixture';
import type { RunCommand } from '../api/run-command';
import type { RunState } from '../api/run-state';
import { applyOptimistic, type Prediction } from './optimistic-run';

const PROVISIONAL = instanceId('provisional0001');
const LEFT_TO_SERVER: Prediction = { kind: 'LEFT_TO_SERVER' };

function predict(command: RunCommand, patch: RunDocumentPatch = {}): Prediction {
  return applyOptimistic(chaosRun(patch), command, realCatalog, PROVISIONAL);
}

function apply(command: RunCommand, patch: RunDocumentPatch = {}): RunState {
  const prediction = predict(command, patch);
  if (prediction.kind !== 'PREDICTED')
    throw new Error(`expected a prediction, got ${prediction.kind}`);
  return prediction.run;
}

function itemsOf(run: RunState) {
  return run.backpack.items.map(({ itemInstanceId, anchor, rotation }) => ({
    id: itemInstanceId,
    anchor,
    rotation,
  }));
}

const popCatChiliLink = {
  recipeCode: 'POP_CAT_FLAMETHROWER',
  primaryInstanceId: 'item0001',
  secondaryInstanceId: 'item0003',
  color: 'GOLD',
  locked: false,
};
const withChili: RunDocumentPatch = {
  items: [
    { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
    { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
    { id: 'item0003', code: 'BIRD_EYE_CHILI', x: 5, y: 2 },
  ],
  recipeLinks: [popCatChiliLink],
};

describe('applyOptimistic', () => {
  it('BUY onto the grid pays the offer price, empties the slot and places a provisional instance', () => {
    const run = apply({
      kind: 'BUY',
      body: { slotIndex: 0, destination: { type: 'GRID', anchor: { x: 3, y: 3 }, rotation: 0 } },
    });
    expect(run.gold).toBe(8);
    expect(run.shop.slots[0]).toEqual({ slotIndex: 0, reserved: false });
    expect(run.backpack.items.at(-1)).toEqual({
      itemInstanceId: PROVISIONAL,
      itemCode: 'DRIED_FISH',
      anchor: { x: 3, y: 3 },
      rotation: 0,
    });
  });

  it('BUY onto exactly one item moves that item into the Storage Box (auto-swap)', () => {
    const run = apply({
      kind: 'BUY',
      body: { slotIndex: 0, destination: { type: 'GRID', anchor: { x: 6, y: 3 }, rotation: 0 } },
    });
    expect(run.backpack.items.map((item) => item.itemInstanceId)).toEqual([
      'item0002',
      PROVISIONAL,
    ]);
    expect(run.backpack.storage).toEqual([{ instanceId: 'item0001', itemCode: 'POP_CAT' }]);
  });

  it('BUY of a bag onto the grid opens it; BUY into the Storage Box stores the code', () => {
    const placed = apply({
      kind: 'BUY',
      body: { slotIndex: 2, destination: { type: 'GRID', anchor: { x: 0, y: 0 }, rotation: 0 } },
    });
    expect(placed.backpack.bags.at(-1)).toEqual({
      bagInstanceId: PROVISIONAL,
      bagCode: 'LEATHER_POUCH',
      anchor: { x: 0, y: 0 },
      rotation: 0,
    });
    const stored = apply({ kind: 'BUY', body: { slotIndex: 2, destination: { type: 'STORAGE' } } });
    expect(stored.backpack.storage).toEqual([
      { instanceId: PROVISIONAL, itemCode: 'LEATHER_POUCH' },
    ]);
    expect(stored.gold).toBe(7);
  });

  it('BUY that the run cannot afford or from an empty slot is left to the server', () => {
    const command: RunCommand = {
      kind: 'BUY',
      body: { slotIndex: 0, destination: { type: 'STORAGE' } },
    };
    expect(predict(command, { gold: 2 })).toEqual(LEFT_TO_SERVER);
    expect(predict(command, { offers: [undefined, ...CHAOS_OFFERS.slice(1)] })).toEqual(
      LEFT_TO_SERVER,
    );
  });

  it('SELL refunds floor(price × 50%) and removes the piece from the grid, storage or bags', () => {
    const sold = apply({ kind: 'SELL', body: { instanceId: instanceId('item0002') } });
    expect(sold.gold).toBe(13);
    expect(itemsOf(sold).map((item) => item.id)).toEqual(['item0001']);

    const pouch = { bags: [...CHAOS_BAGS, { id: 'bag00003', code: 'LEATHER_POUCH', x: 0, y: 0 }] };
    const bagSold = apply({ kind: 'SELL', body: { instanceId: instanceId('bag00003') } }, pouch);
    expect(bagSold.gold).toBe(13);
    expect(bagSold.backpack.bags).toHaveLength(2);
  });

  it('PLACE_ITEM moves a grid item and drops the recipe lines it was part of', () => {
    const run = apply(
      {
        kind: 'PLACE_ITEM',
        body: { itemInstanceId: instanceId('item0003'), anchor: { x: 2, y: 2 }, rotation: 0 },
      },
      withChili,
    );
    expect(itemsOf(run).at(-1)).toEqual({ id: 'item0003', anchor: { x: 2, y: 2 }, rotation: 0 });
    expect(run.backpack.recipeLinks).toEqual([]);
  });

  it('PLACE_ITEM keeps the lines of items that did not move', () => {
    const run = apply(
      {
        kind: 'PLACE_ITEM',
        body: { itemInstanceId: instanceId('item0002'), anchor: { x: 2, y: 2 }, rotation: 90 },
      },
      withChili,
    );
    expect(run.backpack.recipeLinks).toEqual([popCatChiliLink]);
  });

  it('PLACE_ITEM from the Storage Box onto one item swaps it into the Storage Box', () => {
    const run = apply(
      {
        kind: 'PLACE_ITEM',
        body: { itemInstanceId: instanceId('item0003'), anchor: { x: 7, y: 3 }, rotation: 0 },
      },
      { storage: [{ id: 'item0003', code: 'DRIED_FISH' }] },
    );
    expect(itemsOf(run)).toEqual([
      { id: 'item0001', anchor: { x: 6, y: 2 }, rotation: 0 },
      { id: 'item0003', anchor: { x: 7, y: 3 }, rotation: 0 },
    ]);
    expect(run.backpack.storage).toEqual([
      { instanceId: 'item0002', itemCode: 'HONEYCOMB_SANDAL' },
    ]);
  });

  it('PLACE_ITEM that the client geometry rejects is left to the server', () => {
    const command: RunCommand = {
      kind: 'PLACE_ITEM',
      body: { itemInstanceId: instanceId('item0002'), anchor: { x: 0, y: 0 }, rotation: 0 },
    };
    expect(predict(command)).toEqual(LEFT_TO_SERVER);
  });

  it('STORE_ITEM moves a grid item into the Storage Box', () => {
    const run = apply({ kind: 'STORE_ITEM', body: { itemInstanceId: instanceId('item0002') } });
    expect(itemsOf(run).map((item) => item.id)).toEqual(['item0001']);
    expect(run.backpack.storage).toEqual([
      { instanceId: 'item0002', itemCode: 'HONEYCOMB_SANDAL' },
    ]);
  });

  it('PLACE_BAG moves a grid bag or opens a stored one', () => {
    const moved = apply({
      kind: 'PLACE_BAG',
      body: { bagInstanceId: instanceId('bag00001'), anchor: { x: 2, y: 1 }, rotation: 90 },
    });
    expect(moved.backpack.bags[0]).toEqual({
      bagInstanceId: 'bag00001',
      bagCode: 'STARTER_BACKPACK',
      anchor: { x: 2, y: 1 },
      rotation: 90,
    });
    const opened = apply(
      {
        kind: 'PLACE_BAG',
        body: { bagInstanceId: instanceId('bag00003'), anchor: { x: 0, y: 0 }, rotation: 0 },
      },
      { storage: [{ id: 'bag00003', code: 'BELT_POUCH' }] },
    );
    expect(opened.backpack.storage).toEqual([]);
    expect(opened.backpack.bags.at(-1)?.bagCode).toBe('BELT_POUCH');
  });

  it('ROLL pays the roll cost and escalates rollCost up to cap; RESERVE flips the slot flag', () => {
    const first = apply({ kind: 'ROLL' });
    expect(first.gold).toBe(9);
    expect(first.shop.rollCost).toBe(3);
    const second = applyOptimistic(first, { kind: 'ROLL' }, realCatalog, PROVISIONAL);
    expect(second.kind).toBe('PREDICTED');
    if (second.kind === 'PREDICTED') {
      expect(second.run.gold).toBe(6);
      expect(second.run.shop.rollCost).toBe(4);
    }
    const atCap = applyOptimistic(
      { ...first, gold: 20, shop: { ...first.shop, rollCost: 6 } },
      { kind: 'ROLL' },
      realCatalog,
      PROVISIONAL,
    );
    expect(atCap.kind).toBe('PREDICTED');
    if (atCap.kind === 'PREDICTED') {
      expect(atCap.run.gold).toBe(14);
      expect(atCap.run.shop.rollCost).toBe(6);
    }
    expect(predict({ kind: 'ROLL' }, { gold: 1 })).toEqual(LEFT_TO_SERVER);
    expect(
      apply({ kind: 'RESERVE', body: { slotIndex: 3, reserved: true } }).shop.slots[3].reserved,
    ).toBe(true);
  });

  it('ROLL spends a free roll instead of gold without escalating rollCost, even at 0 gold', () => {
    const rolled = apply({ kind: 'ROLL' }, { gold: 0, freeRolls: 1 });
    expect(rolled.gold).toBe(0);
    expect(rolled.shop.freeRolls).toBe(0);
    expect(rolled.shop.rollCost).toBe(2);
  });
  it('SET_LOCK locks a line, which turns it blue', () => {
    const run = apply(
      {
        kind: 'SET_LOCK',
        body: {
          primaryInstanceId: instanceId('item0001'),
          secondaryInstanceId: instanceId('item0003'),
          locked: true,
        },
      },
      withChili,
    );
    expect(run.backpack.recipeLinks).toEqual([{ ...popCatChiliLink, color: 'BLUE', locked: true }]);
  });

  it('tells a command that changes nothing apart from one the client cannot predict', () => {
    const unreserve: RunCommand = { kind: 'RESERVE', body: { slotIndex: 3, reserved: false } };
    expect(predict(unreserve)).toEqual({ kind: 'PREDICTED', run: chaosRun() });
    const sellUnknown: RunCommand = { kind: 'SELL', body: { instanceId: instanceId('unknown01') } };
    expect(predict(sellUnknown)).toEqual(LEFT_TO_SERVER);
  });
});
