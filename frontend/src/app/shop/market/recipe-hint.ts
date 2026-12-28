import type { ItemCode } from '../../api/contract';
import type { RecipeDef } from '../../catalog/catalog-parser';

export type RecipeIngredients = Pick<RecipeDef, 'primary' | 'secondary'>;

/** The owned ingredient that the first recipe (in `recipes.json` order) pairs with `offerCode`, if any. */
export function recipeHint(
  offerCode: ItemCode,
  ownedCodes: readonly ItemCode[],
  recipes: readonly RecipeIngredients[],
): ItemCode | undefined {
  const owned = new Set(ownedCodes);
  for (const { primary, secondary } of recipes) {
    if (primary.code === offerCode && owned.has(secondary.code)) return secondary.code;
    if (secondary.code === offerCode && owned.has(primary.code)) return primary.code;
  }
  return undefined;
}
