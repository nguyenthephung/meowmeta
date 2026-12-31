import {
  BAG_MATERIALS,
  CLASS_CODES,
  CLASS_POOLS,
  FX_SIZES,
  FX_STYLES,
  FX_WAVES,
  MATERIALS,
  RARITIES,
  TAGS,
  isItemCode,
  type Branded,
  type ClassCode,
  type ItemCode,
  type Schemas,
} from '../api/contract';
import {
  DEFAULT_SELL_REFUND_PERMILLE,
  MAX_CELL_DX,
  MAX_CELL_DY,
  MAX_MILLIS,
  MAX_MILLI_STAMINA,
  MAX_GOLD,
  MAX_HP,
  MAX_ROUND,
  MAX_STAR_DX,
  MAX_STAR_DY,
  MAX_STAR_SLOTS,
  MAX_FX_DURATION_MS,
  MAX_FX_PITCH_HZ,
  MIN_FX_DURATION_MS,
  MIN_FX_PITCH_HZ,
  MIN_MILLIS,
  PERMILLE,
} from '../api/contract-limits';
import { ContractViolation, JsonReader } from '../api/json-reader';
import { ENDESGA_32 } from '../arena/vfx/endesga32';
import type { Offset, Shape, StarSlot, Tag } from '../grid-geometry/polyomino';
import { effect, type Effect } from './effect-parser';

export type ItemDef = Branded<
  Pick<
    Schemas['Item'],
    'name' | 'material' | 'rarity' | 'price' | 'cooldownMs' | 'staminaCostMilli'
  >
> & {
  readonly kind: 'ITEM';
  readonly code: ItemCode;
  readonly tags: readonly [Tag, ...Tag[]];
  readonly cells: Shape;
  readonly starSlots: readonly StarSlot[];
  readonly sellRefundPermille: number;
  readonly effects: readonly Effect[];
  readonly fx?: Fx;
};

export type FxVoice = Readonly<Schemas['FxVoice']>;
export type Fx = Readonly<Omit<Schemas['Fx'], 'voice'>> & { readonly voice: FxVoice };

export type BagDef = Branded<
  Pick<
    Schemas['Bag'],
    'name' | 'material' | 'rarity' | 'classPool' | 'price' | 'sellable' | 'movable'
  >
> & {
  readonly kind: 'BAG';
  readonly code: ItemCode;
  readonly cells: Shape;
  readonly sellRefundPermille: number;
  readonly effects: readonly Effect[];
};

export type RecipeDef = Branded<Pick<Schemas['Recipe'], 'code'>> & {
  readonly primary: ItemDef;
  readonly secondary: ItemDef;
  readonly result: ItemDef;
};

export type HeroClassDef = Branded<Pick<Schemas['HeroClass'], 'code' | 'name'>> & {
  readonly starterBag: BagDef;
  readonly starterItems: readonly ItemDef[];
};
export interface GameRules {
  readonly heroHp: Readonly<Pick<Schemas['HeroHp'], 'base'>>;
  readonly roundGold: Readonly<Schemas['RoundGold']>;
  readonly interest: {
    readonly cap: number;
    readonly classCap: ReadonlyMap<ClassCode, number>;
  };
  readonly rollCost: Readonly<Schemas['RollCost']>;
}

export type CatalogPiece = ItemDef | BagDef;
export type Delivery = Schemas['DamageAction']['delivery'];
export type DamageVisual = NonNullable<Schemas['DamageAction']['visual']>;

export interface GameCatalog {
  readonly items: ReadonlyMap<ItemCode, ItemDef>;
  readonly bags: ReadonlyMap<ItemCode, BagDef>;
  readonly classes: ReadonlyMap<ClassCode, HeroClassDef>;
  readonly recipes: readonly RecipeDef[];
  readonly rules: GameRules;
  piece(code: ItemCode): CatalogPiece | undefined;
}

type LocalizedName = HeroClassDef['name'];

function code(json: JsonReader): ItemCode {
  return json.branded(isItemCode, 'an UPPER_SNAKE_CASE ItemCode');
}

function localizedName(json: JsonReader): LocalizedName {
  const vi = json.field('vi').string();
  const en = json.optional('en', (field) => field.string());
  return en === undefined ? { vi } : { vi, en };
}

function cell(json: JsonReader): Offset {
  return {
    dx: json.field('dx').int({ min: 0, max: MAX_CELL_DX }),
    dy: json.field('dy').int({ min: 0, max: MAX_CELL_DY }),
  };
}

function starSlot(json: JsonReader): StarSlot {
  return {
    dx: json.field('dx').int({ min: -MAX_STAR_DX, max: MAX_STAR_DX }),
    dy: json.field('dy').int({ min: -MAX_STAR_DY, max: MAX_STAR_DY }),
    accepts: json.field('accepts').array((tag) => tag.oneOf(TAGS), { min: 1 }),
  };
}

function fxVoice(json: JsonReader): FxVoice {
  return {
    wave: json.field('wave').oneOf(FX_WAVES),
    pitchHz: json.field('pitchHz').int({ min: MIN_FX_PITCH_HZ, max: MAX_FX_PITCH_HZ }),
    durationMs: json.field('durationMs').int({ min: MIN_FX_DURATION_MS, max: MAX_FX_DURATION_MS }),
  };
}
function fx(json: JsonReader): Fx {
  return {
    style: json.field('style').oneOf(FX_STYLES),
    color: json.field('color').oneOf(ENDESGA_32),
    size: json.field('size').oneOf(FX_SIZES),
    voice: fxVoice(json.field('voice')),
  };
}
function damageDeliveries(effects: readonly Effect[]): ReadonlySet<Delivery> {
  return new Set(
    effects.flatMap(({ actions }) =>
      actions.flatMap((action) => (action.type === 'DAMAGE' ? [action.delivery] : [])),
    ),
  );
}

function effectsWithOneDelivery(json: JsonReader): Effect[] {
  const effects = json.array(effect);
  const deliveries = damageDeliveries(effects);
  if (deliveries.size > 1) {
    throw new ContractViolation(json.path, 'DAMAGE actions sharing one delivery', [...deliveries]);
  }
  return effects;
}

function item(json: JsonReader): ItemDef {
  const cooldownMs = json.optional('cooldownMs', (field) =>
    field.int({ min: MIN_MILLIS, max: MAX_MILLIS }),
  );
  const staminaCostMilli = json.optional('staminaCostMilli', (field) =>
    field.int({ min: 0, max: MAX_MILLI_STAMINA }),
  );
  const signature = json.optional('fx', fx);
  return {
    kind: 'ITEM',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    tags: json.field('tags').nonEmptyArray((tag) => tag.oneOf(TAGS)),
    material: json.field('material').oneOf(MATERIALS),
    rarity: json.field('rarity').oneOf(RARITIES),
    price: json.field('price').int({ min: 0, max: MAX_GOLD }),
    cells: json.field('cells').nonEmptyArray(cell),
    starSlots:
      json.optional('starSlots', (field) => field.array(starSlot, { max: MAX_STAR_SLOTS })) ?? [],
    sellRefundPermille:
      json.optional('sellRefundPermille', (field) => field.int({ min: 0, max: PERMILLE })) ??
      DEFAULT_SELL_REFUND_PERMILLE,
    effects: effectsWithOneDelivery(json.field('effects')),
    ...(cooldownMs === undefined ? {} : { cooldownMs }),
    ...(staminaCostMilli === undefined ? {} : { staminaCostMilli }),
    ...(signature === undefined ? {} : { fx: signature }),
  };
}

function bag(json: JsonReader): BagDef {
  return {
    kind: 'BAG',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    material: json.field('material').oneOf(BAG_MATERIALS),
    rarity: json.field('rarity').oneOf(RARITIES),
    classPool: json.field('classPool').oneOf(CLASS_POOLS),
    price: json.field('price').int({ min: 0, max: MAX_GOLD }),
    sellable: json.field('sellable').boolean(),
    movable: json.field('movable').boolean(),
    cells: json.field('cells').nonEmptyArray(cell),
    sellRefundPermille: DEFAULT_SELL_REFUND_PERMILLE,
    effects: json.field('effects').array(effect),
  };
}

function itemOf(field: JsonReader, items: ReadonlyMap<ItemCode, ItemDef>): ItemDef {
  const def = items.get(code(field));
  if (def === undefined) {
    throw new ContractViolation(field.path, 'an item code of $.items', field.string());
  }
  return def;
}
function bagOf(field: JsonReader, bags: ReadonlyMap<ItemCode, BagDef>): BagDef {
  const def = bags.get(code(field));
  if (def === undefined) {
    throw new ContractViolation(field.path, 'a bag code of $.bags', field.string());
  }
  return def;
}
function heroClass(
  json: JsonReader,
  items: ReadonlyMap<ItemCode, ItemDef>,
  bags: ReadonlyMap<ItemCode, BagDef>,
): HeroClassDef {
  return {
    code: json.field('code').oneOf(CLASS_CODES),
    name: localizedName(json.field('name')),
    starterBag: bagOf(json.field('starterBag'), bags),
    starterItems: json.field('starterItems').array((field) => itemOf(field, items)),
  };
}
function rules(json: JsonReader): GameRules {
  const economy = json.field('economy');
  const roundGold = economy.field('roundGold');
  const interest = economy.field('interest');
  const rollCost = economy.field('rollCost');
  const gold = (field: JsonReader) => field.int({ min: 0, max: MAX_GOLD });
  return {
    heroHp: { base: json.field('heroHp').field('base').int({ min: 1, max: MAX_HP }) },
    roundGold: {
      base: gold(roundGold.field('base')),
      roundCap: roundGold.field('roundCap').int({ min: 0, max: MAX_ROUND }),
    },
    interest: {
      cap: gold(interest.field('cap')),
      classCap: new Map(
        interest.optional('classCap', (caps) =>
          caps.entries((classCode, cap) => {
            const known = CLASS_CODES.find((member) => member === classCode);
            if (known === undefined) {
              throw new ContractViolation(
                `${caps.path}.${classCode}`,
                'a ClassCode key',
                classCode,
              );
            }
            return [known, gold(cap)] as const;
          }),
        ),
      ),
    },
    rollCost: {
      base: gold(rollCost.field('base')),
      step: gold(rollCost.field('step')),
      cap: gold(rollCost.field('cap')),
    },
  };
}

function recipe(json: JsonReader, items: ReadonlyMap<ItemCode, ItemDef>): RecipeDef {
  const ingredient = (field: JsonReader): ItemDef => itemOf(field, items);
  return {
    code: json.field('code').string(),
    primary: ingredient(json.field('primary')),
    secondary: ingredient(json.field('secondary')),
    result: ingredient(json.field('result')),
  };
}

export function damageDelivery(item: ItemDef): Delivery | undefined {
  const [delivery] = damageDeliveries(item.effects);
  return delivery;
}
export function damageVisual(item: ItemDef): DamageVisual | undefined {
  for (const { actions } of item.effects) {
    for (const action of actions) {
      if (action.type === 'DAMAGE' && action.visual !== undefined) return action.visual;
    }
  }
  return undefined;
}
export function sellRefund(piece: CatalogPiece): number {
  return Math.floor((piece.price * piece.sellRefundPermille) / PERMILLE);
}

export function parseCatalog(value: unknown): GameCatalog {
  const json = new JsonReader(value);
  const items = new Map(
    json
      .field('items')
      .array(item)
      .map((def) => [def.code, def] as const),
  );
  const bags = new Map(
    json
      .field('bags')
      .array(bag)
      .map((def) => [def.code, def] as const),
  );
  const classes = new Map(
    json
      .field('classes')
      .array((entry) => heroClass(entry, items, bags))
      .map((def) => [def.code, def] as const),
  );
  const recipes = json.field('recipes').array((entry) => recipe(entry, items));
  return {
    items,
    bags,
    classes,
    recipes,
    rules: rules(json.field('rules')),
    piece: (pieceCode) => items.get(pieceCode) ?? bags.get(pieceCode),
  };
}
