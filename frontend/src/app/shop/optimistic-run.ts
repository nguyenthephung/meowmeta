import type { InstanceId, ItemCode } from '../api/contract';
import type { RunCommand } from '../api/run-command';
import { STORAGE_CAPACITY } from '../api/contract-limits';
import type {
  Backpack,
  BagPlacement,
  ItemPlacement,
  RunState,
  ShopSlot,
  StoredItem,
} from '../api/run-state';
import { sellRefund, type GameCatalog } from '../catalog/catalog-parser';
import { classifyBagDrop, classifyDrop, isBagEmpty } from '../grid-geometry/placement';
import { boardBags, boardLayout, pieceDef, withoutInstance } from './board';

export type Prediction =
  { readonly kind: 'PREDICTED'; readonly run: RunState } | { readonly kind: 'LEFT_TO_SERVER' };

const LEFT_TO_SERVER: Prediction = { kind: 'LEFT_TO_SERVER' };

type BodyOf<Kind extends RunCommand['kind']> = Extract<
  RunCommand,
  { readonly kind: Kind; readonly body: unknown }
>['body'];

type Owned =
  | { readonly at: 'GRID_ITEM'; readonly item: ItemPlacement }
  | { readonly at: 'GRID_BAG'; readonly bag: BagPlacement }
  | { readonly at: 'STORAGE'; readonly entry: StoredItem };

function findOwned(backpack: Backpack, id: InstanceId): Owned | undefined {
  const item = backpack.items.find((placed) => placed.itemInstanceId === id);
  if (item !== undefined) return { at: 'GRID_ITEM', item };
  const bag = backpack.bags.find((placed) => placed.bagInstanceId === id);
  if (bag !== undefined) return { at: 'GRID_BAG', bag };
  const entry = backpack.storage.find((stored) => stored.instanceId === id);
  return entry === undefined ? undefined : { at: 'STORAGE', entry };
}

function codeOf(owned: Owned) {
  switch (owned.at) {
    case 'GRID_ITEM':
      return owned.item.itemCode;
    case 'GRID_BAG':
      return owned.bag.bagCode;
    case 'STORAGE':
      return owned.entry.itemCode;
  }
}

function isEmptyGridBag(
  backpack: Backpack,
  catalog: GameCatalog,
  { bagCode, anchor, rotation }: BagPlacement,
): boolean {
  return isBagEmpty(boardLayout(backpack, catalog), {
    cells: pieceDef(catalog, bagCode).cells,
    anchor,
    rotation,
  });
}

function stored(backpack: Backpack, entry: StoredItem): Backpack | undefined {
  return backpack.storage.length >= STORAGE_CAPACITY
    ? undefined
    : { ...backpack, storage: [...backpack.storage, entry] };
}

function droppedItem(
  backpack: Backpack,
  catalog: GameCatalog,
  placement: ItemPlacement,
): Backpack | undefined {
  const def = catalog.items.get(placement.itemCode);
  if (def === undefined) return undefined;
  const { anchor, rotation } = placement;
  const verdict = classifyDrop(boardLayout(backpack, catalog), {
    cells: def.cells,
    anchor,
    rotation,
  });
  switch (verdict.kind) {
    case 'SNAP_BACK':
      return undefined;
    case 'PLACE':
      return { ...backpack, items: [...backpack.items, placement] };
    case 'SWAP': {
      const displaced = backpack.items.find((item) => item.itemInstanceId === verdict.displaced);
      if (displaced === undefined) return undefined;
      const rest = withoutInstance(backpack, displaced.itemInstanceId);
      return stored(
        { ...rest, items: [...rest.items, placement] },
        { instanceId: displaced.itemInstanceId, itemCode: displaced.itemCode },
      );
    }
  }
}

function droppedBag(
  backpack: Backpack,
  catalog: GameCatalog,
  placement: BagPlacement,
): Backpack | undefined {
  const def = catalog.bags.get(placement.bagCode);
  if (def === undefined) return undefined;
  const { anchor, rotation } = placement;
  const verdict = classifyBagDrop(boardBags(backpack, catalog), {
    cells: def.cells,
    anchor,
    rotation,
  });
  return verdict.kind === 'PLACE'
    ? { ...backpack, bags: [...backpack.bags, placement] }
    : undefined;
}

function boughtInto(
  backpack: Backpack,
  catalog: GameCatalog,
  destination: BodyOf<'BUY'>['destination'],
  code: ItemCode,
  id: InstanceId,
): Backpack | undefined {
  if (destination.type === 'STORAGE') return stored(backpack, { instanceId: id, itemCode: code });
  const { anchor, rotation } = destination;
  return pieceDef(catalog, code).kind === 'ITEM'
    ? droppedItem(backpack, catalog, { itemInstanceId: id, itemCode: code, anchor, rotation })
    : droppedBag(backpack, catalog, { bagInstanceId: id, bagCode: code, anchor, rotation });
}

function predicted(run: RunState): Prediction {
  return { kind: 'PREDICTED', run };
}

function bought(
  run: RunState,
  body: BodyOf<'BUY'>,
  catalog: GameCatalog,
  id: InstanceId,
): Prediction {
  const offer = run.shop.slots[body.slotIndex]?.offer;
  if (offer === undefined || offer.price > run.gold) return LEFT_TO_SERVER;
  const backpack = boughtInto(run.backpack, catalog, body.destination, offer.itemCode, id);
  if (backpack === undefined) return LEFT_TO_SERVER;
  const emptied: ShopSlot = { slotIndex: body.slotIndex, reserved: false };
  return predicted({
    ...withBackpack(run, backpack),
    gold: run.gold - offer.price,
    shop: {
      ...run.shop,
      slots: run.shop.slots.map((slot) => (slot.slotIndex === body.slotIndex ? emptied : slot)),
    },
  });
}

function sold(run: RunState, id: InstanceId, catalog: GameCatalog): Prediction {
  const owned = findOwned(run.backpack, id);
  if (owned === undefined) return LEFT_TO_SERVER;
  const piece = pieceDef(catalog, codeOf(owned));
  const refused =
    piece.kind === 'BAG' &&
    (!piece.sellable ||
      (owned.at === 'GRID_BAG' && !isEmptyGridBag(run.backpack, catalog, owned.bag)));
  return refused
    ? LEFT_TO_SERVER
    : predicted({
        ...withBackpack(run, withoutInstance(run.backpack, id)),
        gold: run.gold + sellRefund(piece),
      });
}

function placedItem(
  backpack: Backpack,
  body: BodyOf<'PLACE_ITEM'>,
  catalog: GameCatalog,
): Backpack | undefined {
  const owned = findOwned(backpack, body.itemInstanceId);
  if (owned === undefined || owned.at === 'GRID_BAG') return undefined;
  return droppedItem(withoutInstance(backpack, body.itemInstanceId), catalog, {
    ...body,
    itemCode: codeOf(owned),
  });
}

function storedItem(backpack: Backpack, id: InstanceId): Backpack | undefined {
  const owned = findOwned(backpack, id);
  if (owned?.at !== 'GRID_ITEM') return undefined;
  return stored(withoutInstance(backpack, id), { instanceId: id, itemCode: owned.item.itemCode });
}

function placedBag(
  backpack: Backpack,
  body: BodyOf<'PLACE_BAG'>,
  catalog: GameCatalog,
): Backpack | undefined {
  const owned = findOwned(backpack, body.bagInstanceId);
  if (owned === undefined || owned.at === 'GRID_ITEM') return undefined;
  if (owned.at === 'GRID_BAG' && !isEmptyGridBag(backpack, catalog, owned.bag)) return undefined;
  return droppedBag(withoutInstance(backpack, body.bagInstanceId), catalog, {
    ...body,
    bagCode: codeOf(owned),
  });
}

function lockSet(backpack: Backpack, body: BodyOf<'SET_LOCK'>): Backpack | undefined {
  const isLine = (link: Backpack['recipeLinks'][number]) =>
    link.primaryInstanceId === body.primaryInstanceId &&
    link.secondaryInstanceId === body.secondaryInstanceId;
  if (!backpack.recipeLinks.some(isLine)) return undefined;
  return {
    ...backpack,
    recipeLinks: backpack.recipeLinks.map((link) =>
      isLine(link)
        ? { ...link, locked: body.locked, color: body.locked ? 'BLUE' : link.color }
        : link,
    ),
  };
}

function placementKey({ anchor, rotation }: ItemPlacement): string {
  return `${anchor.x},${anchor.y}@${rotation}`;
}

function inServerOrder<Entry>(
  serverOrder: readonly Entry[],
  next: readonly Entry[],
  idOf: (entry: Entry) => InstanceId,
): Entry[] {
  const rank = new Map(serverOrder.map((entry, index) => [idOf(entry), index]));
  const rankOf = (entry: Entry) => rank.get(idOf(entry)) ?? serverOrder.length;
  return [...next].sort((a, b) => rankOf(a) - rankOf(b));
}

function linksBetweenUnmovedItems(before: Backpack, next: Backpack): Backpack['recipeLinks'] {
  const was = new Map(before.items.map((item) => [item.itemInstanceId, placementKey(item)]));
  const now = new Map(next.items.map((item) => [item.itemInstanceId, placementKey(item)]));
  const unmoved = (id: InstanceId) => now.has(id) && now.get(id) === was.get(id);
  return next.recipeLinks.filter(
    (link) => unmoved(link.primaryInstanceId) && unmoved(link.secondaryInstanceId),
  );
}

function withBackpack(run: RunState, next: Backpack): RunState {
  const before = run.backpack;
  return {
    ...run,
    backpack: {
      ...next,
      bags: inServerOrder(before.bags, next.bags, (bag) => bag.bagInstanceId),
      items: inServerOrder(before.items, next.items, (item) => item.itemInstanceId),
      recipeLinks: linksBetweenUnmovedItems(before, next),
    },
  };
}

function rearranged(run: RunState, next: Backpack | undefined): Prediction {
  return next === undefined ? LEFT_TO_SERVER : predicted(withBackpack(run, next));
}

function rolled(run: RunState, catalog: GameCatalog): Prediction {
  const { shop } = run;
  if (shop.freeRolls > 0)
    return predicted({ ...run, shop: { ...shop, freeRolls: shop.freeRolls - 1 } });
  if (run.gold < shop.rollCost) return LEFT_TO_SERVER;
  const { step, cap } = catalog.rules.rollCost;
  return predicted({
    ...run,
    gold: run.gold - shop.rollCost,
    shop: { ...shop, rollCost: Math.min(cap, shop.rollCost + step) },
  });
}
export function applyOptimistic(
  run: RunState,
  command: RunCommand,
  catalog: GameCatalog,
  provisionalId: InstanceId,
): Prediction {
  switch (command.kind) {
    case 'BUY':
      return bought(run, command.body, catalog, provisionalId);
    case 'SELL':
      return sold(run, command.body.instanceId, catalog);
    case 'ROLL':
      return rolled(run, catalog);
    case 'RESERVE': {
      const { slotIndex, reserved } = command.body;
      const slots = run.shop.slots.map((slot) =>
        slot.slotIndex === slotIndex ? { ...slot, reserved } : slot,
      );
      return predicted({ ...run, shop: { ...run.shop, slots } });
    }
    case 'PLACE_ITEM':
      return rearranged(run, placedItem(run.backpack, command.body, catalog));
    case 'STORE_ITEM':
      return rearranged(run, storedItem(run.backpack, command.body.itemInstanceId));
    case 'PLACE_BAG':
      return rearranged(run, placedBag(run.backpack, command.body, catalog));
    case 'SET_LOCK':
      return rearranged(run, lockSet(run.backpack, command.body));
  }
}
