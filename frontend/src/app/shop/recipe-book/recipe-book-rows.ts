import type { ItemCode } from '../../api/contract';
import type { ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import type { RecipeCode } from '../discovered-recipes';
import { spriteSrc, type SpriteSrc } from '../piece-style';
import { SECRET_RESULT } from '../tooltip/tooltip-view';

export interface RecipeIngredient {
  readonly code: ItemCode;
  readonly name: string;
  readonly src: SpriteSrc | undefined;
  readonly owned: boolean;
  readonly revealed: boolean;
}

export interface RecipeResult {
  readonly code: ItemCode;
  readonly name: string;
  readonly src: SpriteSrc | undefined;
  readonly discovered: boolean;
}

export interface RecipeBookRow {
  readonly code: RecipeCode;
  readonly ingredients: readonly [RecipeIngredient, RecipeIngredient];
  readonly result: RecipeResult;
}

function usesOwnedItem({ ingredients }: RecipeBookRow): boolean {
  return ingredients.some(({ owned }) => owned);
}

export function recipeBookRows(
  recipes: readonly RecipeDef[],
  ownedCodes: ReadonlySet<ItemCode>,
  discovered: ReadonlySet<RecipeCode>,
): RecipeBookRow[] {
  const ingredient = (item: ItemDef, known: boolean): RecipeIngredient => {
    const owned = ownedCodes.has(item.code);
    const revealed = known || owned;
    return {
      code: item.code,
      name: revealed ? item.name.vi : SECRET_RESULT,
      src: revealed ? spriteSrc(item.code) : undefined,
      owned,
      revealed,
    };
  };
  const rows = recipes.map((recipe): RecipeBookRow => {
    const known = discovered.has(recipe.code);
    return {
      code: recipe.code,
      ingredients: [ingredient(recipe.primary, known), ingredient(recipe.secondary, known)],
      result: {
        code: recipe.result.code,
        name: known ? recipe.result.name.vi : SECRET_RESULT,
        src: known ? spriteSrc(recipe.result.code) : undefined,
        discovered: known,
      },
    };
  });
  return [...rows.filter(usesOwnedItem), ...rows.filter((row) => !usesOwnedItem(row))];
}
