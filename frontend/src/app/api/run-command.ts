import type { Branded, Schemas } from './contract';
import type { paths } from './generated/api-contract';

type Body<Name extends keyof Schemas> = Branded<Schemas[Name]>;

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

type RunPostPath = {
  [Path in keyof paths]: Path extends `/api/runs/{runId}/${infer Rest}`
    ? paths[Path] extends { readonly post: object }
      ? Rest
      : never
    : never;
}[keyof paths];

export const COMMAND_PATHS = {
  BUY: 'shop/buy',
  SELL: 'shop/sell',
  ROLL: 'shop/roll',
  RESERVE: 'shop/reserve',
  PLACE_ITEM: 'grid/place',
  STORE_ITEM: 'grid/storage',
  PLACE_BAG: 'grid/bags/place',
  SET_LOCK: 'crafting/locks',
} as const satisfies Readonly<Record<RunCommand['kind'], RunPostPath>>;
