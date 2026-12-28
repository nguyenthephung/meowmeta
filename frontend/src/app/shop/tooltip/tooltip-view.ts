import { TAGS, type ItemCode, type Rarity, type Tag } from '../../api/contract';
import type { CatalogPiece, ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import { effectLines, oneDecimal } from '../../catalog/effect-text';
import type { RecipeCode } from '../discovered-recipes';
import { footprint } from '../piece-style';

export const TOOLTIP_WIDTH_PX = 256;
const TOOLTIP_GAP_PX = 8;
export const SECRET_RESULT = '???';

export interface TooltipView {
  readonly code: ItemCode;
  readonly name: string;
  readonly rarity: Rarity;
  readonly tags: readonly Tag[];
  readonly price: string;
  readonly footprint: string;
  readonly cooldown: string | undefined;
  readonly stamina: string | undefined;
  readonly starSlots: string | undefined;
  readonly effects: readonly string[];
  readonly recipes: readonly string[];
}

export interface ClientRectLike {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

export interface TooltipPlacement {
  readonly left: number;
  readonly top: number | undefined;
  readonly bottom: number | undefined;
}

export interface TooltipAnchor {
  readonly rect: ClientRectLike;
  readonly viewport: ViewportSize;
}

function starSlotText(item: ItemDef): string | undefined {
  if (item.starSlots.length === 0) return undefined;
  const accepted = new Set(item.starSlots.flatMap((slot) => slot.accepts));
  const tags = TAGS.filter((tag) => accepted.has(tag));
  return `${item.starSlots.length} ô ★ nhận ${tags.join(', ')}`;
}

function recipeLines(
  code: ItemCode,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): string[] {
  return recipes.flatMap(({ code: recipeCode, primary, secondary, result }) => {
    if (result.code === code) return [`Ghép từ ${primary.name.vi} + ${secondary.name.vi}`];
    const partner =
      primary.code === code ? secondary : secondary.code === code ? primary : undefined;
    if (partner === undefined) return [];
    const made = discovered.has(recipeCode) ? result.name.vi : SECRET_RESULT;
    return [`Ghép với ${partner.name.vi} → ${made}`];
  });
}

export function tooltipView(
  piece: CatalogPiece,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): TooltipView {
  const { columns, rows } = footprint(piece.cells);
  const common = {
    code: piece.code,
    name: piece.name.vi,
    rarity: piece.rarity,
    price: `${piece.price}g`,
    footprint: `${columns}×${rows}`,
    effects: effectLines(piece.effects),
  };
  if (piece.kind === 'BAG') {
    return {
      ...common,
      tags: ['BAG'],
      cooldown: undefined,
      stamina: undefined,
      starSlots: undefined,
      recipes: [],
    };
  }
  return {
    ...common,
    tags: piece.tags,
    cooldown: piece.cooldownMs === undefined ? undefined : `${oneDecimal(piece.cooldownMs)} giây`,
    stamina:
      piece.staminaCostMilli === undefined
        ? undefined
        : `${oneDecimal(piece.staminaCostMilli)} Stamina`,
    starSlots: starSlotText(piece),
    recipes: recipeLines(piece.code, recipes, discovered),
  };
}

export function placeTooltip(anchor: ClientRectLike, viewport: ViewportSize): TooltipPlacement {
  const fitsRight =
    anchor.right + TOOLTIP_GAP_PX + TOOLTIP_WIDTH_PX <= viewport.width - TOOLTIP_GAP_PX;
  const left = fitsRight
    ? anchor.right + TOOLTIP_GAP_PX
    : anchor.left - TOOLTIP_GAP_PX - TOOLTIP_WIDTH_PX;
  const inTopHalf = anchor.top + anchor.bottom < viewport.height;
  return inTopHalf
    ? { left, top: anchor.top, bottom: undefined }
    : { left, top: undefined, bottom: viewport.height - anchor.bottom };
}

export function anchorOf(element: Element): TooltipAnchor {
  const root = element.ownerDocument.documentElement;
  return {
    rect: element.getBoundingClientRect(),
    viewport: { width: root.clientWidth, height: root.clientHeight },
  };
}
