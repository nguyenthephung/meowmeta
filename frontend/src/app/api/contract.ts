import type { components } from './generated/api-contract';

export type Schemas = components['schemas'];

declare const brand: unique symbol;
export type Brand<T, Name extends string> = T & { readonly [brand]: Name };

export type ItemCode = Brand<Schemas['ItemCode'], 'ItemCode'>;
export type InstanceId = Brand<Schemas['InstanceId'], 'InstanceId'>;
export type RunId = Brand<Schemas['RunId'], 'RunId'>;

export type ClassCode = Schemas['ClassCode'];
export type Rarity = Schemas['Rarity'];
export type Tag = Schemas['Tag'];
export type Rotation = Schemas['Rotation'];
export type ErrorCode = Schemas['ErrorCode'];
export type GridPoint = Readonly<Schemas['GridPoint']>;

interface BrandedFields {
  readonly runId: RunId;
  readonly itemCode: ItemCode;
  readonly bagCode: ItemCode;
  readonly instanceId: InstanceId;
  readonly itemInstanceId: InstanceId;
  readonly bagInstanceId: InstanceId;
  readonly primaryInstanceId: InstanceId;
  readonly secondaryInstanceId: InstanceId;
}

/** A generated schema type, deeply readonly, with its item code and instance id fields branded. */
export type Branded<T> = T extends readonly (infer E)[]
  ? readonly Branded<E>[]
  : T extends object
    ? { readonly [K in keyof T]: K extends keyof BrandedFields ? BrandedFields[K] : Branded<T[K]> }
    : T;

const ITEM_CODE = /^[A-Z][A-Z0-9_]*$/;
const ITEM_CODE_MAX_LENGTH = 48;
const INSTANCE_ID = /^[a-z0-9]{8,32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isItemCode(value: string): value is ItemCode {
  return ITEM_CODE.test(value) && value.length <= ITEM_CODE_MAX_LENGTH;
}

export function isInstanceId(value: string): value is InstanceId {
  return INSTANCE_ID.test(value);
}

export function isRunId(value: string): value is RunId {
  return UUID.test(value);
}

export function asInstanceId(value: string): InstanceId {
  if (!isInstanceId(value)) throw new Error(`not an InstanceId: ${value}`);
  return value;
}

/** Lists every member of the union `T` exactly as written; the compiler rejects a missing or extra member. */
export const allOf =
  <T>() =>
  <const L extends readonly T[]>(members: L & ([T] extends [L[number]] ? unknown : never)): L =>
    members;

export const CLASS_CODES = allOf<ClassCode>()(['CHAOS', 'RICH', 'EMO', 'TECH']);
export const RARITIES = allOf<Rarity>()(['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE']);
export const TAGS = allOf<Tag>()(['CAT', 'WEAPON', 'FOOD', 'ARMOR', 'GEM', 'ACCESSORY', 'BAG']);
export const ROTATIONS = allOf<Rotation>()([0, 90, 180, 270]);
export const RUN_STATUSES = allOf<Schemas['RunStatus']>()(['IN_PROGRESS', 'SURVIVAL', 'VICTORY', 'GAME_OVER']);
export const RUN_PHASES = allOf<Schemas['RunPhase']>()(['SHOP', 'SUBCLASS_SELECT', 'VICTORY_CHOICE', 'ENDED']);
export const LINK_COLORS = allOf<Schemas['RecipeLink']['color']>()(['GOLD', 'BLUE']);
export const ERROR_CODES = allOf<ErrorCode>()([
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'RUN_LOCKED',
  'IDEMPOTENCY_KEY_REUSED',
  'WRONG_PHASE',
  'NOT_ENOUGH_GOLD',
  'SHOP_SLOT_EMPTY',
  'PLACEMENT_OUT_OF_BOUNDS',
  'PLACEMENT_ON_LOCKED_CELL',
  'PLACEMENT_OVERLAPS_MULTIPLE',
  'PLACEMENT_OVERLAPS_BAG',
  'STORAGE_FULL',
  'BAG_NOT_EMPTY',
  'NOT_SELLABLE',
  'NOT_MOVABLE',
  'RECIPE_LINK_NOT_FOUND',
  'SUBCLASS_NOT_OFFERED',
]);
