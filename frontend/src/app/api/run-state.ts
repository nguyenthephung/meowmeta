import {
  CLASS_CODES,
  LINK_COLORS,
  RARITIES,
  ROTATIONS,
  RUN_PHASES,
  RUN_STATUSES,
  isInstanceId,
  isItemCode,
  type GridPoint,
  type InstanceId,
  type Branded,
  type ItemCode,
  type Schemas,
} from './contract';
import { JsonReader } from './json-reader';

export type RunState = Branded<Schemas['RunState']>;
export type Backpack = RunState['backpack'];
export type BagPlacement = Backpack['bags'][number];
export type ItemPlacement = Backpack['items'][number];
export type StoredItem = Backpack['storage'][number];
export type RecipeLink = Backpack['recipeLinks'][number];
export type ShopState = RunState['shop'];
export type ShopSlot = ShopState['slots'][number];
export type ShopOffer = NonNullable<ShopSlot['offer']>;
export type BuildStats = RunState['buildStats'];

const GRID_COLUMNS = 9;
const GRID_ROWS = 7;
const SHOP_SLOTS = 5;
/** GDD 2.1: the Storage Box never holds more than 12 entries (items and bags). */
export const STORAGE_CAPACITY = 12;
const MAX_HEARTS = 5;
const MAX_TROPHIES = 18;
const MAX_ROUND = 18;
const MAX_GOLD = 999;
const SUBCLASS_OFFER_SIZE = 3;

const NON_NEGATIVE = { min: 0 };
const GOLD = { min: 0, max: MAX_GOLD };

function itemCode(json: JsonReader): ItemCode {
  return json.branded(isItemCode, 'an UPPER_SNAKE_CASE ItemCode');
}

function instanceId(json: JsonReader): InstanceId {
  return json.branded(isInstanceId, 'an InstanceId matching ^[a-z0-9]{8,32}$');
}

function gridPoint(json: JsonReader): GridPoint {
  return {
    x: json.field('x').int({ min: 0, max: GRID_COLUMNS - 1 }),
    y: json.field('y').int({ min: 0, max: GRID_ROWS - 1 }),
  };
}

function bagPlacement(json: JsonReader): BagPlacement {
  return {
    bagInstanceId: instanceId(json.field('bagInstanceId')),
    bagCode: itemCode(json.field('bagCode')),
    anchor: gridPoint(json.field('anchor')),
    rotation: json.field('rotation').oneOf(ROTATIONS),
  };
}

function itemPlacement(json: JsonReader): ItemPlacement {
  return {
    itemInstanceId: instanceId(json.field('itemInstanceId')),
    itemCode: itemCode(json.field('itemCode')),
    anchor: gridPoint(json.field('anchor')),
    rotation: json.field('rotation').oneOf(ROTATIONS),
  };
}

function storedItem(json: JsonReader): StoredItem {
  return {
    instanceId: instanceId(json.field('instanceId')),
    itemCode: itemCode(json.field('itemCode')),
  };
}

function recipeLink(json: JsonReader): RecipeLink {
  return {
    recipeCode: json.field('recipeCode').string(),
    primaryInstanceId: instanceId(json.field('primaryInstanceId')),
    secondaryInstanceId: instanceId(json.field('secondaryInstanceId')),
    color: json.field('color').oneOf(LINK_COLORS),
    locked: json.field('locked').boolean(),
  };
}

function backpack(json: JsonReader): Backpack {
  return {
    bags: json.field('bags').array(bagPlacement),
    items: json.field('items').array(itemPlacement),
    storage: json.field('storage').array(storedItem, { max: STORAGE_CAPACITY }),
    recipeLinks: json.field('recipeLinks').array(recipeLink),
  };
}

function shopOffer(json: JsonReader): ShopOffer {
  return {
    itemCode: itemCode(json.field('itemCode')),
    rarity: json.field('rarity').oneOf(RARITIES),
    price: json.field('price').int(GOLD),
    onSale: json.field('onSale').boolean(),
  };
}

function shopSlot(json: JsonReader): ShopSlot {
  const slotIndex = json.field('slotIndex').int({ min: 0, max: SHOP_SLOTS - 1 });
  const reserved = json.field('reserved').boolean();
  const offer = json.optional('offer', shopOffer);
  return offer === undefined ? { slotIndex, reserved } : { slotIndex, reserved, offer };
}

function buildStats(json: JsonReader): BuildStats {
  return {
    dpsMilli: json.field('dpsMilli').int(NON_NEGATIVE),
    staminaUseMilliPerSec: json.field('staminaUseMilliPerSec').int(NON_NEGATIVE),
    staminaRegenMilliPerSec: json.field('staminaRegenMilliPerSec').int(NON_NEGATIVE),
  };
}

export function parseRunState(value: unknown): RunState {
  const json = new JsonReader(value);
  const subclassCode = json.optional('subclassCode', (field) => field.string());
  const subclassOffer = json.optional('subclassOffer', (field) =>
    field.array((code) => code.string(), { min: SUBCLASS_OFFER_SIZE, max: SUBCLASS_OFFER_SIZE }),
  );
  return {
    runId: json.field('runId').string(),
    classCode: json.field('classCode').oneOf(CLASS_CODES),
    ...(subclassCode === undefined ? {} : { subclassCode }),
    round: json.field('round').int({ min: 1, max: MAX_ROUND }),
    hearts: json.field('hearts').int({ min: 0, max: MAX_HEARTS }),
    trophies: json.field('trophies').int({ min: 0, max: MAX_TROPHIES }),
    gold: json.field('gold').int(GOLD),
    status: json.field('status').oneOf(RUN_STATUSES),
    phase: json.field('phase').oneOf(RUN_PHASES),
    ...(subclassOffer === undefined ? {} : { subclassOffer }),
    backpack: backpack(json.field('backpack')),
    shop: {
      slots: json.field('shop').field('slots').array(shopSlot, { min: SHOP_SLOTS, max: SHOP_SLOTS }),
      rollCost: json.field('shop').field('rollCost').int(GOLD),
    },
    buildStats: buildStats(json.field('buildStats')),
  };
}
