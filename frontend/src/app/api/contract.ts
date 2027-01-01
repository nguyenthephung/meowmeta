import { MAX_TICK } from './contract-limits';
import type { components } from './generated/api-contract';

export type Schemas = components['schemas'];

declare const brand: unique symbol;
export type Brand<T, Name extends string> = T & { readonly [brand]: Name };

export type ItemCode = Brand<Schemas['ItemCode'], 'ItemCode'>;
export type InstanceId = Brand<Schemas['InstanceId'], 'InstanceId'>;
export type RunId = Brand<Schemas['RunId'], 'RunId'>;
export type GuestId = Brand<Schemas['GuestId'], 'GuestId'>;
export type SubclassCode = Brand<Schemas['SubclassCode'], 'SubclassCode'>;
export type Tick = Brand<Schemas['Tick'], 'Tick'>;

export type ClassCode = Schemas['ClassCode'];
export type MetaOpponentKind = Schemas['MetaOpponentKind'];
export type ClassPool = Schemas['ClassPool'];
export type Rarity = Schemas['Rarity'];
export type Tag = Schemas['Tag'];
export type Material = Schemas['Material'];
export type BagMaterial = Schemas['Bag']['material'];
export type Rotation = Schemas['Rotation'];
export type ErrorCode = Schemas['ErrorCode'];
export type GridPoint = Readonly<Schemas['GridPoint']>;
export type StatusType = Schemas['StatusType'];
export type Side = Schemas['Side'];

interface BrandedFields {
  readonly runId: RunId;
  readonly subclassCode: SubclassCode;
  readonly itemCode: ItemCode;
  readonly bagCode: ItemCode;
  readonly instanceId: InstanceId;
  readonly itemInstanceId: InstanceId;
  readonly bagInstanceId: InstanceId;
  readonly primaryInstanceId: InstanceId;
  readonly secondaryInstanceId: InstanceId;
  readonly resultInstanceId: InstanceId;
  readonly resultItemCode: ItemCode;
  readonly tick: Tick;
  readonly totalTicks: Tick;
}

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

export function isSubclassCode(value: string): value is SubclassCode {
  return ITEM_CODE.test(value) && value.length <= ITEM_CODE_MAX_LENGTH;
}
export function isInstanceId(value: string): value is InstanceId {
  return INSTANCE_ID.test(value);
}

export function isUuid(value: string): value is string {
  return UUID.test(value);
}
export function isRunId(value: string): value is RunId {
  return UUID.test(value);
}
export function isGuestId(value: string): value is GuestId {
  return UUID.test(value);
}
export function isTick(value: number): value is Tick {
  return Number.isInteger(value) && value >= 0 && value <= MAX_TICK;
}
export function asTick(value: number): Tick {
  if (!isTick(value)) throw new RangeError(`not a Tick in 0..${MAX_TICK}: ${value}`);
  return value;
}

export function asInstanceId(value: string): InstanceId {
  if (!isInstanceId(value)) throw new Error(`not an InstanceId: ${value}`);
  return value;
}

export const allOf =
  <T>() =>
  <const L extends readonly T[]>(members: L & ([T] extends [L[number]] ? unknown : never)): L =>
    members;

export const CLASS_CODES = allOf<ClassCode>()(['CHAOS', 'RICH', 'EMO', 'TECH']);
export const META_OPPONENT_KINDS = allOf<MetaOpponentKind>()(['ALL', 'GHOST', 'BOT']);
export const CLASS_POOLS = allOf<ClassPool>()(['ALL', ...CLASS_CODES]);
export const RARITIES = allOf<Rarity>()(['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE']);
export const TAGS = allOf<Tag>()(['CAT', 'WEAPON', 'FOOD', 'ARMOR', 'GEM', 'ACCESSORY', 'BAG']);
export const MATERIALS = allOf<Material>()([
  'METAL',
  'CLOTH',
  'LEATHER',
  'PAPER',
  'WOOD',
  'GLASS',
  'CERAMIC',
  'FOOD',
  'CAT',
]);
export const BAG_MATERIALS = allOf<BagMaterial>()(['CLOTH', 'LEATHER']);
export const ROTATIONS = allOf<Rotation>()([0, 90, 180, 270]);
export const RUN_STATUSES = allOf<Schemas['RunStatus']>()([
  'IN_PROGRESS',
  'SURVIVAL',
  'VICTORY',
  'GAME_OVER',
]);
export const RUN_PHASES = allOf<Schemas['RunPhase']>()([
  'SHOP',
  'SUBCLASS_SELECT',
  'VICTORY_CHOICE',
  'ENDED',
]);
export const STATUS_TYPES = allOf<StatusType>()([
  'BLOCK',
  'HASTE',
  'EMPOWER',
  'REGEN',
  'LUCK',
  'VAMPIRISM',
  'THORNS',
  'POISON',
  'BURN',
  'BLIND',
  'COLD',
]);
export const SIDES = allOf<Side>()(['LEFT', 'RIGHT']);
export const FX_STYLES = allOf<Schemas['Fx']['style']>()([
  'SWING',
  'STAB',
  'SLAM',
  'THROW',
  'SHOT',
  'BEAM',
  'WAVE',
  'BURST',
  'RAIN',
  'BUBBLE',
  'SPARKLE',
  'SHIELD',
]);
export const FX_SIZES = allOf<Schemas['Fx']['size']>()(['SMALL', 'MEDIUM', 'LARGE']);
export const FX_WAVES = allOf<Schemas['FxVoice']['wave']>()([
  'SINE',
  'SQUARE',
  'SAWTOOTH',
  'TRIANGLE',
  'NOISE',
]);
export const LINK_COLORS = allOf<Schemas['RecipeLink']['color']>()(['GOLD', 'BLUE']);
export const ERROR_CODES = allOf<ErrorCode>()([
  'VALIDATION_FAILED',
  'FORBIDDEN',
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
  'RATE_LIMITED',
]);
