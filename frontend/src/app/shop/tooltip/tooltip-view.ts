import { TAGS, type ItemCode, type Rarity, type Tag } from '../../api/contract';
import type { CatalogPiece, ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import { effectLines, oneDecimal } from '../../catalog/effect-text';
import { COMMON_TEXT, FX_STYLE_NAMES, TOOLTIP_TEXT } from '../../i18n/strings.vi';
import type { RecipeCode } from '../discovered-recipes';
import { footprint } from '../piece-style';

export const TOOLTIP_WIDTH_PX = 280;
const TOOLTIP_GAP_PX = 8;
export const SECRET_RESULT = '???';

export interface EffectSpan {
  readonly kind: 'TRIGGER' | 'NUMBER' | 'TEXT';
  readonly text: string;
}

const NUMBER_TOKEN = /([+-]?\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?%?)/g;

export function effectSpans(line: string): readonly EffectSpan[] {
  const spans: EffectSpan[] = [];
  const colon = line.indexOf(':');
  const body = colon >= 0 ? line.slice(colon + 1) : line;
  if (colon >= 0) spans.push({ kind: 'TRIGGER', text: line.slice(0, colon + 1) });
  let cursor = 0;
  for (const match of body.matchAll(NUMBER_TOKEN)) {
    const start = match.index;
    if (start > cursor) spans.push({ kind: 'TEXT', text: body.slice(cursor, start) });
    spans.push({ kind: 'NUMBER', text: match[0] });
    cursor = start + match[0].length;
  }
  if (cursor < body.length) spans.push({ kind: 'TEXT', text: body.slice(cursor) });
  return spans;
}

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
  readonly fx: { readonly text: string; readonly color: string } | undefined;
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
  readonly opensAbove?: ClientRectLike;
}

function starSlotText(item: ItemDef): string | undefined {
  if (item.starSlots.length === 0) return undefined;
  const accepted = new Set(item.starSlots.flatMap((slot) => slot.accepts));
  const tags = TAGS.filter((tag) => accepted.has(tag));
  return TOOLTIP_TEXT.starSlots(item.starSlots.length, tags.join(', '));
}

function recipeLines(
  code: ItemCode,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): string[] {
  const lines: string[] = [];
  let secretCount = 0;
  for (const { code: recipeCode, primary, secondary, result } of recipes) {
    if (result.code === code) {
      lines.push(TOOLTIP_TEXT.craftedFrom(primary.name.vi, secondary.name.vi));
      continue;
    }
    const partner =
      primary.code === code ? secondary : secondary.code === code ? primary : undefined;
    if (partner === undefined) continue;
    if (discovered.has(recipeCode)) {
      lines.push(TOOLTIP_TEXT.craftsWith(partner.name.vi, result.name.vi));
    } else {
      secretCount += 1;
    }
  }
  if (secretCount > 0) lines.push(TOOLTIP_TEXT.secretRecipes(secretCount));
  return lines;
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
    price: COMMON_TEXT.gold(piece.price),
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
      fx: undefined,
    };
  }
  return {
    ...common,
    tags: piece.tags,
    cooldown:
      piece.cooldownMs === undefined
        ? undefined
        : TOOLTIP_TEXT.seconds(oneDecimal(piece.cooldownMs)),
    stamina:
      piece.staminaCostMilli === undefined
        ? undefined
        : TOOLTIP_TEXT.staminaAmount(oneDecimal(piece.staminaCostMilli)),
    starSlots: starSlotText(piece),
    recipes: recipeLines(piece.code, recipes, discovered),
    fx:
      piece.fx === undefined
        ? undefined
        : { text: TOOLTIP_TEXT.fx(FX_STYLE_NAMES[piece.fx.style]), color: piece.fx.color },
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

export function placeTooltipAbove(
  anchor: ClientRectLike,
  area: ClientRectLike,
  viewport: ViewportSize,
): TooltipPlacement {
  const centred = (anchor.left + anchor.right - TOOLTIP_WIDTH_PX) / 2;
  const rightmost = Math.max(area.left, area.right - TOOLTIP_WIDTH_PX);
  return {
    left: Math.round(Math.min(Math.max(centred, area.left), rightmost)),
    top: undefined,
    bottom: viewport.height - area.top + TOOLTIP_GAP_PX,
  };
}

export function placeAt({ rect, viewport, opensAbove }: TooltipAnchor): TooltipPlacement {
  return opensAbove === undefined
    ? placeTooltip(rect, viewport)
    : placeTooltipAbove(rect, opensAbove, viewport);
}

export function anchorOf(element: Element, opensAbove?: Element): TooltipAnchor {
  const root = element.ownerDocument.documentElement;
  return {
    rect: element.getBoundingClientRect(),
    viewport: { width: root.clientWidth, height: root.clientHeight },
    ...(opensAbove === undefined ? {} : { opensAbove: opensAbove.getBoundingClientRect() }),
  };
}
