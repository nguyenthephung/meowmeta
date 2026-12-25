import type { Branded, Schemas } from './contract';

type Body<Name extends keyof Schemas> = Branded<Schemas[Name]>;

/** One Shop, Grid or Crafting mutation of `docs/API_CONTRACT.yaml`, with its request body. */
export type RunCommand =
  | { readonly kind: 'BUY'; readonly body: Body<'BuyRequest'> }
  | { readonly kind: 'SELL'; readonly body: Body<'SellRequest'> }
  | { readonly kind: 'ROLL' }
  | { readonly kind: 'RESERVE'; readonly body: Body<'ReserveRequest'> }
  | { readonly kind: 'PLACE_ITEM'; readonly body: Body<'PlaceItemRequest'> }
  | { readonly kind: 'STORE_ITEM'; readonly body: Body<'StoreItemRequest'> }
  | { readonly kind: 'PLACE_BAG'; readonly body: Body<'PlaceBagRequest'> }
  | { readonly kind: 'SET_LOCK'; readonly body: Body<'CraftingLockRequest'> };

export type ShopSlotIndex = Schemas['ShopSlotIndex'];

export const COMMAND_PATHS: Readonly<Record<RunCommand['kind'], string>> = {
  BUY: 'shop/buy',
  SELL: 'shop/sell',
  ROLL: 'shop/roll',
  RESERVE: 'shop/reserve',
  PLACE_ITEM: 'grid/place',
  STORE_ITEM: 'grid/storage',
  PLACE_BAG: 'grid/bags/place',
  SET_LOCK: 'crafting/locks',
};
