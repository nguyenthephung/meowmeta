import {
  CLASS_CODES,
  CLASS_POOLS,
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
  MAX_COOLDOWN_MS,
  MAX_GOLD,
  MAX_STAR_DX,
  MAX_STAR_DY,
  MAX_STAR_SLOTS,
  MIN_COOLDOWN_MS,
  PERMILLE,
} from '../api/contract-limits';
import { JsonReader } from '../api/json-reader';
import type { Offset, Shape, StarSlot, Tag } from '../grid-geometry/polyomino';

export type ItemDef = Branded<Pick<Schemas['Item'], 'name' | 'rarity' | 'price' | 'cooldownMs'>> & {
  readonly kind: 'ITEM';
  readonly code: ItemCode;
  readonly tags: readonly [Tag, ...Tag[]];
  readonly cells: Shape;
  readonly starSlots: readonly StarSlot[];
  readonly sellRefundPermille: number;
};

export type BagDef = Branded<
  Pick<Schemas['Bag'], 'name' | 'rarity' | 'classPool' | 'price' | 'sellable' | 'movable'>
> & {
  readonly kind: 'BAG';
  readonly code: ItemCode;
  readonly cells: Shape;
  readonly sellRefundPermille: number;
};

export type HeroClassDef = Branded<Pick<Schemas['HeroClass'], 'code' | 'name'>>;

export type CatalogPiece = ItemDef | BagDef;

export interface GameCatalog {
  readonly items: ReadonlyMap<ItemCode, ItemDef>;
  readonly bags: ReadonlyMap<ItemCode, BagDef>;
  readonly classes: ReadonlyMap<ClassCode, HeroClassDef>;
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

function item(json: JsonReader): ItemDef {
  const cooldownMs = json.optional('cooldownMs', (field) =>
    field.int({ min: MIN_COOLDOWN_MS, max: MAX_COOLDOWN_MS }),
  );
  return {
    kind: 'ITEM',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    tags: json.field('tags').nonEmptyArray((tag) => tag.oneOf(TAGS)),
    rarity: json.field('rarity').oneOf(RARITIES),
    price: json.field('price').int({ min: 0, max: MAX_GOLD }),
    cells: json.field('cells').nonEmptyArray(cell),
    starSlots:
      json.optional('starSlots', (field) => field.array(starSlot, { max: MAX_STAR_SLOTS })) ?? [],
    sellRefundPermille:
      json.optional('sellRefundPermille', (field) => field.int({ min: 0, max: PERMILLE })) ??
      DEFAULT_SELL_REFUND_PERMILLE,
    ...(cooldownMs === undefined ? {} : { cooldownMs }),
  };
}

function bag(json: JsonReader): BagDef {
  return {
    kind: 'BAG',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    rarity: json.field('rarity').oneOf(RARITIES),
    classPool: json.field('classPool').oneOf(CLASS_POOLS),
    price: json.field('price').int({ min: 0, max: MAX_GOLD }),
    sellable: json.field('sellable').boolean(),
    movable: json.field('movable').boolean(),
    cells: json.field('cells').nonEmptyArray(cell),
    sellRefundPermille: DEFAULT_SELL_REFUND_PERMILLE,
  };
}

function heroClass(json: JsonReader): HeroClassDef {
  return {
    code: json.field('code').oneOf(CLASS_CODES),
    name: localizedName(json.field('name')),
  };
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
      .array(heroClass)
      .map((def) => [def.code, def] as const),
  );
  return {
    items,
    bags,
    classes,
    piece: (pieceCode) => items.get(pieceCode) ?? bags.get(pieceCode),
  };
}
