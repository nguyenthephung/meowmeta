import {
  CLASS_CODES,
  LINK_COLORS,
  RARITIES,
  ROTATIONS,
  RUN_PHASES,
  RUN_STATUSES,
  isInstanceId,
  isItemCode,
  isRunId,
  isSubclassCode,
  type GridPoint,
  type InstanceId,
  type Branded,
  type ItemCode,
  type Schemas,
  type SubclassCode,
} from './contract';
import {
  GRID_COLUMNS,
  GRID_ROWS,
  MAX_GOLD,
  MAX_HEARTS,
  MAX_ROUND,
  MAX_FREE_ROLLS,
  MAX_TROPHIES,
  SHOP_SLOTS,
  STORAGE_CAPACITY,
  SUBCLASS_OFFER_SIZE,
} from './contract-limits';
import { ContractViolation, JsonReader } from './json-reader';

type RunPhase = Schemas['RunPhase'];
type RunStateFields = Omit<Branded<Schemas['RunState']>, 'phase' | 'subclassOffer'>;
export type SubclassOffer = readonly [SubclassCode, SubclassCode, SubclassCode];
export type RunState =
  | (RunStateFields & {
      readonly phase: 'SUBCLASS_SELECT';
      readonly subclassOffer: SubclassOffer;
    })
  | (RunStateFields & {
      readonly phase: Exclude<RunPhase, 'SUBCLASS_SELECT'>;
      readonly subclassOffer?: never;
    });
export type Backpack = RunState['backpack'];
export type BagPlacement = Backpack['bags'][number];
export type ItemPlacement = Backpack['items'][number];
export type StoredItem = Backpack['storage'][number];
export type RecipeLink = Backpack['recipeLinks'][number];
export type ShopState = RunState['shop'];
export type ShopSlot = ShopState['slots'][number];
export type ShopOffer = NonNullable<ShopSlot['offer']>;
export type BuildStats = RunState['buildStats'];
export type RunEconomy = RunState['economy'];
export type RoundIncome = RunEconomy['lastIncome'];

const NON_NEGATIVE = { min: 0 };
const GOLD = { min: 0, max: MAX_GOLD };

export function itemCode(json: JsonReader): ItemCode {
  return json.branded(isItemCode, 'an UPPER_SNAKE_CASE ItemCode');
}

export function instanceId(json: JsonReader): InstanceId {
  return json.branded(isInstanceId, 'an InstanceId matching ^[a-z0-9]{8,32}$');
}

function gridPoint(json: JsonReader): GridPoint {
  return {
    x: json.field('x').int({ min: 0, max: GRID_COLUMNS - 1 }),
    y: json.field('y').int({ min: 0, max: GRID_ROWS - 1 }),
  };
}

export function bagPlacement(json: JsonReader): BagPlacement {
  return {
    bagInstanceId: instanceId(json.field('bagInstanceId')),
    bagCode: itemCode(json.field('bagCode')),
    anchor: gridPoint(json.field('anchor')),
    rotation: json.field('rotation').oneOf(ROTATIONS),
  };
}

export function itemPlacement(json: JsonReader): ItemPlacement {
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

function roundIncome(json: JsonReader): RoundIncome {
  return {
    base: json.field('base').int(GOLD),
    interest: json.field('interest').int(GOLD),
    streak: json.field('streak').int(GOLD),
  };
}
function economy(json: JsonReader): RunEconomy {
  return {
    winStreak: json.field('winStreak').int({ min: 0, max: MAX_ROUND }),
    lossStreak: json.field('lossStreak').int({ min: 0, max: MAX_ROUND }),
    lastIncome: roundIncome(json.field('lastIncome')),
  };
}
function shopState(json: JsonReader): ShopState {
  return {
    slots: json.field('slots').array(shopSlot, { min: SHOP_SLOTS, max: SHOP_SLOTS }),
    rollCost: json.field('rollCost').int(GOLD),
    freeRolls: json.field('freeRolls').int({ min: 0, max: MAX_FREE_ROLLS }),
  };
}
export function rollPrice(shop: ShopState): number {
  return shop.freeRolls > 0 ? 0 : shop.rollCost;
}
function buildStats(json: JsonReader): BuildStats {
  return {
    dpsMilli: json.field('dpsMilli').int(NON_NEGATIVE),
    staminaUseMilliPerSec: json.field('staminaUseMilliPerSec').int(NON_NEGATIVE),
    staminaRegenMilliPerSec: json.field('staminaRegenMilliPerSec').int(NON_NEGATIVE),
  };
}

export function subclassCode(json: JsonReader): SubclassCode {
  return json.branded(isSubclassCode, 'an UPPER_SNAKE_CASE SubclassCode');
}
function subclassOffer(json: JsonReader): SubclassOffer {
  const [first, second, third] = json.array(subclassCode, {
    min: SUBCLASS_OFFER_SIZE,
    max: SUBCLASS_OFFER_SIZE,
  });
  if (first === undefined || second === undefined || third === undefined) {
    throw new ContractViolation(json.path, `${SUBCLASS_OFFER_SIZE} SubclassCodes`, undefined);
  }
  return [first, second, third];
}
export function parseRunState(value: unknown): RunState {
  const json = new JsonReader(value);
  const picked = json.optional('subclassCode', subclassCode);
  const fields: RunStateFields = {
    runId: json.field('runId').branded(isRunId, 'a UUID RunId'),
    classCode: json.field('classCode').oneOf(CLASS_CODES),
    ...(picked === undefined ? {} : { subclassCode: picked }),
    round: json.field('round').int({ min: 1, max: MAX_ROUND }),
    hearts: json.field('hearts').int({ min: 0, max: MAX_HEARTS }),
    trophies: json.field('trophies').int({ min: 0, max: MAX_TROPHIES }),
    gold: json.field('gold').int(GOLD),
    economy: economy(json.field('economy')),
    status: json.field('status').oneOf(RUN_STATUSES),
    backpack: backpack(json.field('backpack')),
    shop: shopState(json.field('shop')),
    buildStats: buildStats(json.field('buildStats')),
  };
  const phase = json.field('phase').oneOf(RUN_PHASES);
  if (phase === 'SUBCLASS_SELECT') {
    return { ...fields, phase, subclassOffer: subclassOffer(json.field('subclassOffer')) };
  }
  json.field('subclassOffer').absent();
  return { ...fields, phase };
}
