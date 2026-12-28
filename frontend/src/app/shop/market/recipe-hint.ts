import type { ItemCode } from '../../api/contract';
import type { RecipeDef } from '../../catalog/catalog-parser';
export type RecipeIngredients = Pick<RecipeDef, 'primary' | 'secondary'>;
export interface RecipeHint<Recipe extends RecipeIngredients> {
  readonly ingredient: ItemCode;
  readonly recipe: Recipe;
}
/** The owned ingredient that the first recipe (in `recipes.json` order) pairs with `offerCode`, if any. */
export function recipeHint<Recipe extends RecipeIngredients>(
  offerCode: ItemCode,
  ownedCodes: readonly ItemCode[],
  recipes: readonly Recipe[],
): RecipeHint<Recipe> | undefined {
  const owned = new Set(ownedCodes);
  for (const recipe of recipes) {
    const { primary, secondary } = recipe;
    if (primary.code === offerCode && owned.has(secondary.code)) {
      return { ingredient: secondary.code, recipe };
    }
    if (secondary.code === offerCode && owned.has(primary.code)) {
      return { ingredient: primary.code, recipe };
    }
  }
  return undefined;
}
