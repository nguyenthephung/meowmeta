import type { ItemCode } from '../../api/contract';
import type { ItemDef, RecipeDef } from '../../catalog/catalog-parser';
import type { RecipeCode } from '../discovered-recipes';
import { spriteSrc, type SpriteSrc } from '../piece-style';
import { SECRET_RESULT } from '../tooltip/tooltip-view';

interface RecipePart {
  readonly code: ItemCode;
  readonly name: string;
  readonly src: SpriteSrc;
}

export interface RecipeIngredient extends RecipePart {
  readonly owned: boolean;
}

export interface RecipeBookRow {
  readonly code: RecipeCode;
  readonly ingredients: readonly [RecipeIngredient, RecipeIngredient];
  readonly result: RecipePart & { readonly discovered: boolean };
}

function part(item: ItemDef): RecipePart {
  return { code: item.code, name: item.name.vi, src: spriteSrc(item.code) };
}

function usesOwnedItem({ ingredients }: RecipeBookRow): boolean {
  return ingredients.some(({ owned }) => owned);
}

export function recipeBookRows(
  recipes: readonly RecipeDef[],
  ownedCodes: ReadonlySet<ItemCode>,
  discovered: ReadonlySet<RecipeCode>,
): RecipeBookRow[] {
  const ingredient = (item: ItemDef): RecipeIngredient => ({
    ...part(item),
    owned: ownedCodes.has(item.code),
  });
  const rows = recipes.map((recipe): RecipeBookRow => {
    const known = discovered.has(recipe.code);
    const result = part(recipe.result);
    return {
      code: recipe.code,
      ingredients: [ingredient(recipe.primary), ingredient(recipe.secondary)],
      result: { ...result, discovered: known, name: known ? result.name : SECRET_RESULT },
    };
  });
  return [...rows.filter(usesOwnedItem), ...rows.filter((row) => !usesOwnedItem(row))];
}
