import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { GRID_COLUMNS, GRID_ROWS } from '../../api/contract-limits';
import type { RecipeDef } from '../../catalog/catalog-parser';
import type { LinkView } from '../backpack-grid/backpack-view';
import type { RecipeCode } from '../discovered-recipes';
import { CELL_PX } from '../piece-style';
import { SECRET_RESULT } from '../tooltip/tooltip-view';
import { RECIPE_TEXT } from '../../i18n/strings.vi';
const LOCK_BUTTON_PX = 20;
const LINK_TOOLTIP_WIDTH_PX = 224;
const LINK_TOOLTIP_GAP_PX = 14;
export const UNFUSED_LINK_TEXT = RECIPE_TEXT.unfused;
export function linkTooltipText(
  link: Pick<LinkView, 'recipeCode' | 'color'>,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): string {
  if (link.color === 'BLUE') return UNFUSED_LINK_TEXT;
  const recipe = recipes.find(({ code }) => code === link.recipeCode);
  if (recipe === undefined) throw new Error(`recipe link ${link.recipeCode} is not in the catalog`);
  return RECIPE_TEXT.fuses(discovered.has(recipe.code) ? recipe.result.name.vi : SECRET_RESULT);
}
function midpointPx(link: LinkView, axis: 'x' | 'y'): number {
  return ((link.from[axis] + link.to[axis]) / 2) * CELL_PX;
}
@Component({
  selector: 'mm-recipe-lines',
  templateUrl: './recipe-lines.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeLines {
  protected readonly text = RECIPE_TEXT;
  readonly links = input.required<readonly LinkView[]>();
  readonly recipes = input.required<readonly RecipeDef[]>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly interactive = input(true);
  readonly toggleLock = output<LinkView>();
  protected readonly cellPx = CELL_PX;
  protected readonly widthPx = GRID_COLUMNS * CELL_PX;
  protected readonly heightPx = GRID_ROWS * CELL_PX;
  protected readonly buttonPx = LOCK_BUTTON_PX;
  protected readonly tooltipWidthPx = LINK_TOOLTIP_WIDTH_PX;
  protected readonly hovered = signal<string | undefined>(undefined);
  protected readonly tooltip = computed(() => {
    const key = this.hovered();
    const link = this.links().find((candidate) => candidate.key === key);
    if (link === undefined || !this.interactive()) return undefined;
    const left = Math.min(
      Math.max(0, midpointPx(link, 'x') - LINK_TOOLTIP_WIDTH_PX / 2),
      this.widthPx - LINK_TOOLTIP_WIDTH_PX,
    );
    return {
      key: link.key,
      color: link.color,
      left,
      bottom: this.heightPx - midpointPx(link, 'y') + LINK_TOOLTIP_GAP_PX,
      text: linkTooltipText(link, this.recipes(), this.discovered()),
    };
  });
  protected midpoint(link: LinkView, axis: 'x' | 'y'): number {
    return midpointPx(link, axis) - LOCK_BUTTON_PX / 2;
  }
  protected leave(link: LinkView): void {
    if (this.hovered() === link.key) this.hovered.set(undefined);
  }
}
