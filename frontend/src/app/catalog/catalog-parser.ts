import {
  CLASS_CODES,
  RARITIES,
  TAGS,
  isItemCode,
  type Branded,
  type ClassCode,
  type ItemCode,
  type Schemas,
} from '../api/contract';
import { JsonReader } from '../api/json-reader';
import type { Offset, Shape, StarSlot, Tag } from '../grid-geometry/polyomino';

export type ItemDef = Branded<Pick<Schemas['Item'], 'name' | 'rarity' | 'price'>> & {
  readonly kind: 'ITEM';
  readonly code: ItemCode;
  readonly tags: readonly [Tag, ...Tag[]];
  readonly cells: Shape;
  readonly starSlots: readonly StarSlot[];
  readonly sellRefundPermille: number;
};

export type BagDef = Branded<Pick<Schemas['Bag'], 'name' | 'rarity' | 'price' | 'sellable' | 'movable'>> & {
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

const MAX_CELL_DX = 8;
const MAX_CELL_DY = 6;
const MAX_STAR_DX = 9;
const MAX_STAR_DY = 7;
const MAX_STAR_SLOTS = 8;
const MAX_GOLD = 999;
const PERMILLE = 1000;
/** GDD 2.5: items without `sellRefundPermille`, and every bag, refund 50% of the catalog price. */
const DEFAULT_SELL_REFUND_PERMILLE = 500;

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
  return {
    kind: 'ITEM',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    tags: json.field('tags').nonEmptyArray((tag) => tag.oneOf(TAGS)),
    rarity: json.field('rarity').oneOf(RARITIES),
    price: json.field('price').int({ min: 0, max: MAX_GOLD }),
    cells: json.field('cells').nonEmptyArray(cell),
    starSlots: json.optional('starSlots', (field) => field.array(starSlot, { max: MAX_STAR_SLOTS })) ?? [],
    sellRefundPermille:
      json.optional('sellRefundPermille', (field) => field.int({ min: 0, max: PERMILLE })) ??
      DEFAULT_SELL_REFUND_PERMILLE,
  };
}

function bag(json: JsonReader): BagDef {
  return {
    kind: 'BAG',
    code: code(json.field('code')),
    name: localizedName(json.field('name')),
    rarity: json.field('rarity').oneOf(RARITIES),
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

/** GDD 2.5: `floor(price × sellRefundPermille / 1000)` on the catalog price, whatever was paid. */
export function sellRefund(piece: CatalogPiece): number {
  return Math.floor((piece.price * piece.sellRefundPermille) / PERMILLE);
}

/** Parses `GET /api/catalog` into lookups by code; only the fields the client renders are kept. */
export function parseCatalog(value: unknown): GameCatalog {
  const json = new JsonReader(value);
  const items = new Map(json.field('items').array(item).map((def) => [def.code, def] as const));
  const bags = new Map(json.field('bags').array(bag).map((def) => [def.code, def] as const));
  const classes = new Map(json.field('classes').array(heroClass).map((def) => [def.code, def] as const));
  return {
    items,
    bags,
    classes,
    piece: (pieceCode) => items.get(pieceCode) ?? bags.get(pieceCode),
  };
}
