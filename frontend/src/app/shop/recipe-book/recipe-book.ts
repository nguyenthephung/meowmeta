import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import { spriteSrc } from '../piece-style';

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
  readonly recipes = input.required<readonly RecipeDef[]>();
  readonly closed = output();
  protected readonly entries = computed(() =>
    this.recipes().map((recipe) => ({
      code: recipe.code,
      primary: part(recipe.primary),
      secondary: part(recipe.secondary),
      result: part(recipe.result),
    })),
  );
}
