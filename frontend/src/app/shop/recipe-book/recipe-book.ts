import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import type { RecipeCode } from '../discovered-recipes';
import { spriteSrc } from '../piece-style';
import { SECRET_RESULT } from '../tooltip/tooltip-view';
import { COMMON_TEXT, RECIPE_TEXT } from '../../i18n/strings.vi';
function part(item: ItemDef) {
  return { code: item.code, name: item.name.vi, src: spriteSrc(item.code) };
}
@Component({
  selector: 'mm-recipe-book',
  templateUrl: './recipe-book.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class RecipeBook {
  protected readonly text = RECIPE_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly recipes = input.required<readonly RecipeDef[]>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly closed = output();
  protected readonly entries = computed(() =>
    this.recipes().map((recipe) => {
      const discovered = this.discovered().has(recipe.code);
      const result = part(recipe.result);
      return {
        code: recipe.code,
        ingredients: [part(recipe.primary), part(recipe.secondary)],
        result: { ...result, discovered, name: discovered ? result.name : SECRET_RESULT },
      };
    }),
  );
}
