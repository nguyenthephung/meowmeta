import type { ItemCode, Rarity } from '../../api/contract';
import type { Fx, ItemDef } from '../../catalog/catalog-parser';
import type { Tag } from '../../grid-geometry/polyomino';
import { spriteSrc, type SpriteSrc } from '../../shop/piece-style';
import type { DotShape } from './particle';
import type { RayPattern } from './vfx-events';
const SHAPE_TAGS = ['CAT', 'WEAPON', 'FOOD', 'ARMOR', 'GEM', 'ACCESSORY'] as const;
type ShapeTag = (typeof SHAPE_TAGS)[number];
const MUZZLE_SHAPE: Readonly<Record<ShapeTag, DotShape>> = {
  CAT: 'PAW',
  WEAPON: 'DASH',
  FOOD: 'CRUMB',
  ARMOR: 'HEX',
  GEM: 'CRYSTAL',
  ACCESSORY: 'PLUS',
};
const RAY_PATTERNS: readonly RayPattern[] = ['STRAIGHT_4', 'DIAGONAL_4', 'RAYS_8', 'RAYS_6'];
const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
/** FNV-1a 32-bit hash of the UTF-16 code units of an ASCII string. */
export function fnv1a32(text: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let at = 0; at < text.length; at++) {
    hash = Math.imul(hash ^ text.charCodeAt(at), FNV_PRIME);
  }
  return hash >>> 0;
}
export function rayPatternOf(code: ItemCode): RayPattern {
  const pattern = RAY_PATTERNS[fnv1a32(code) % RAY_PATTERNS.length];
  if (pattern === undefined) throw new Error(`no ray pattern for ${code}`);
  return pattern;
}
export function muzzleShapeOf(tags: readonly Tag[]): DotShape {
  const tag = SHAPE_TAGS.find((candidate) => tags.includes(candidate));
  if (tag === undefined) throw new Error(`no muzzle shape for tags ${tags.join(', ')}`);
  return MUZZLE_SHAPE[tag];
}
export interface Signature {
  readonly style: Fx['style'];
  readonly color: Fx['color'];
  readonly size: Fx['size'];
  readonly sprite: SpriteSrc;
  readonly muzzle: DotShape;
  readonly rays: RayPattern;
}
/** The 6 data axes that make the trigger effect of one item its own (GDD 7.1 "Chữ ký từng món"). */
export function signatureOf(item: ItemDef & { readonly fx: Fx }): Signature {
  const { style, color, size } = item.fx;
  return {
    style,
    color,
    size,
    sprite: spriteSrc(item.code),
    muzzle: muzzleShapeOf(item.tags),
    rays: rayPatternOf(item.code),
  };
}
export function signatureKey(item: ItemDef & { readonly fx: Fx }): string {
  const { style, color, size, sprite, muzzle, rays } = signatureOf(item);
  return [style, color, size, sprite, muzzle, rays].join('|');
}
export interface RarityTier {
  readonly extraRings: number;
  readonly afterimages: number;
  readonly extraShards: number;
  readonly rimsEnemyPanel: boolean;
  readonly streaks: boolean;
  readonly outlinesOwner: boolean;
}
const BASE_TIER: RarityTier = {
  extraRings: 0,
  afterimages: 3,
  extraShards: 0,
  rimsEnemyPanel: false,
  streaks: false,
  outlinesOwner: false,
};
const EPIC_TIER: RarityTier = { ...BASE_TIER, extraRings: 1, afterimages: 5, extraShards: 4 };
const LEGENDARY_TIER: RarityTier = { ...EPIC_TIER, extraRings: 2, rimsEnemyPanel: true };
const GODLY_TIER: RarityTier = { ...LEGENDARY_TIER, streaks: true };
/** What each Rarity adds to a trigger; every tier holds all of the tier below (GDD 7.1 "Bậc Rarity khi kích hoạt"). */
export const RARITY_TIER: Readonly<Record<Rarity, RarityTier>> = {
  COMMON: BASE_TIER,
  RARE: { ...BASE_TIER, extraRings: 1 },
  EPIC: EPIC_TIER,
  LEGENDARY: LEGENDARY_TIER,
  GODLY: GODLY_TIER,
  UNIQUE: { ...GODLY_TIER, outlinesOwner: true },
};
