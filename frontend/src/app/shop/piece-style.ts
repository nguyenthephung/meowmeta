import type { ItemCode, Rarity, Tag } from '../api/contract';
import type { GameCatalog } from '../catalog/catalog-parser';
import { pieceDef } from './board';

export const RARITY_BORDER: Readonly<Record<Rarity, string>> = {
  COMMON: 'border-rarity-common',
  RARE: 'border-rarity-rare',
  EPIC: 'border-rarity-epic',
  LEGENDARY: 'border-rarity-legendary',
  GODLY: 'border-rarity-godly',
  UNIQUE: 'border-rarity-unique',
};

export const TAG_FILL: Readonly<Record<Tag, string>> = {
  CAT: 'bg-tag-cat',
  WEAPON: 'bg-tag-weapon',
  FOOD: 'bg-tag-food',
  ARMOR: 'bg-tag-armor',
  GEM: 'bg-tag-gem',
  ACCESSORY: 'bg-tag-accessory',
  BAG: 'bg-tag-bag',
};

export const CELL_PX = 48;

export interface PieceLabel {
  readonly code: ItemCode;
  readonly name: string;
  readonly classes: string;
}

export function describePiece(catalog: GameCatalog, code: ItemCode): PieceLabel {
  const piece = pieceDef(catalog, code);
  const fill = piece.kind === 'ITEM' ? TAG_FILL[piece.tags[0]] : TAG_FILL.BAG;
  return { code, name: piece.name.vi, classes: `${fill} ${RARITY_BORDER[piece.rarity]}` };
}
