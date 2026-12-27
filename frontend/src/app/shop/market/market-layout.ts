import type { Tag } from '../../api/contract';
import type { ShopSlotIndex } from '../../api/run-command';
import type { Shape } from '../../grid-geometry/polyomino';
import { MARKET_SLOT_FRAME, thumbnailCellPx } from '../piece-style';
export type MarketArea = 'MAT' | 'CAGE';
export type StallOffer =
  | {
      readonly kind: 'OFFER';
      readonly slotIndex: ShopSlotIndex;
      readonly tags: readonly Tag[];
      readonly cells: Shape;
    }
  | { readonly kind: 'SOLD'; readonly slotIndex: ShopSlotIndex; readonly area: MarketArea };
export interface MarketRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export type MarketCell = MarketRect & {
  readonly slotIndex: ShopSlotIndex;
  readonly area: MarketArea;
} & ({ readonly kind: 'OFFER'; readonly cellPx: number } | { readonly kind: 'SOLD' });
export interface MarketLayout {
  readonly mat: MarketRect;
  readonly cage: MarketRect;
  readonly cells: readonly MarketCell[];
}
export const MARKET_SLOT = { width: 128, height: 160 } as const;
export const STALL_TOP = 514;
export const STALL_HEIGHT = 200;
const STALL_LEFT = 8;
export const AREA_FRAME = 16;
const JITTER_PX = 4;
const SLOT_GAP = 16;
const AREA_GAP = 8;
const AREA_INSET = AREA_FRAME + JITTER_PX;
const SLOT_STRIDE = MARKET_SLOT.width + SLOT_GAP;
const JITTER_SPAN = 2 * JITTER_PX + 1;
export function areaOf(tags: readonly Tag[]): MarketArea {
  return tags.includes('CAT') ? 'CAGE' : 'MAT';
}
function stallArea(offer: StallOffer): MarketArea {
  return offer.kind === 'OFFER' ? areaOf(offer.tags) : offer.area;
}
function areaWidth(slots: number): number {
  return 2 * AREA_INSET + Math.max(1, slots) * SLOT_STRIDE - SLOT_GAP;
}
function handPlaced(round: number, slotIndex: ShopSlotIndex): { dx: number; dy: number } {
  let hash = Math.imul(round ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(slotIndex + 1, 0xc2b2ae35);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  const unsigned = hash >>> 0;
  return {
    dx: (unsigned % JITTER_SPAN) - JITTER_PX,
    dy: (Math.floor(unsigned / JITTER_SPAN) % JITTER_SPAN) - JITTER_PX,
  };
}
function bySlot(a: StallOffer, b: StallOffer): number {
  return a.slotIndex - b.slotIndex;
}
function placeRow(
  row: readonly StallOffer[],
  area: MarketArea,
  rect: MarketRect,
  round: number,
): MarketCell[] {
  return row.map((offer, order) => {
    const { dx, dy } = handPlaced(round, offer.slotIndex);
    const box = {
      slotIndex: offer.slotIndex,
      area,
      left: rect.left + AREA_INSET + order * SLOT_STRIDE + dx,
      top: rect.top + AREA_INSET + dy,
      width: MARKET_SLOT.width,
      height: MARKET_SLOT.height,
    };
    return offer.kind === 'OFFER'
      ? { ...box, kind: 'OFFER', cellPx: thumbnailCellPx(offer.cells, MARKET_SLOT_FRAME) }
      : { ...box, kind: 'SOLD' };
  });
}
export function marketLayout(offers: readonly StallOffer[], round: number): MarketLayout {
  const sorted = [...offers].sort(bySlot);
  const goods = sorted.filter((offer) => stallArea(offer) === 'MAT');
  const cats = sorted.filter((offer) => stallArea(offer) === 'CAGE');
  const mat = {
    left: STALL_LEFT,
    top: STALL_TOP,
    width: areaWidth(goods.length),
    height: STALL_HEIGHT,
  };
  const cage = {
    left: mat.left + mat.width + AREA_GAP,
    top: STALL_TOP,
    width: areaWidth(cats.length),
    height: STALL_HEIGHT,
  };
  return {
    mat,
    cage,
    cells: [...placeRow(goods, 'MAT', mat, round), ...placeRow(cats, 'CAGE', cage, round)],
  };
}
