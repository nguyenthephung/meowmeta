import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ItemCode } from '../../api/contract';
import type { RecipeDef } from '../../catalog/catalog-parser';
import type { RecipeCode } from '../discovered-recipes';
import { COMMON_TEXT, RECIPE_TEXT } from '../../i18n/strings.vi';
import { recipeBookRows } from './recipe-book-rows';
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
  readonly ownedCodes = input.required<ReadonlySet<ItemCode>>();
  readonly closed = output();
  protected readonly entries = computed(() =>
    recipeBookRows(this.recipes(), this.ownedCodes(), this.discovered()),
  );
  protected readonly progress = computed(() =>
    RECIPE_TEXT.discovered(
      this.entries().filter(({ result }) => result.discovered).length,
      this.recipes().length,
    ),
  );
}
