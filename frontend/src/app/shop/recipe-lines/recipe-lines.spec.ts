import { realCatalog } from '../../../testing/catalog-fixture';
import { SECRET_RESULT } from '../tooltip/tooltip-view';
import { linkTooltipText, UNFUSED_LINK_TEXT } from './recipe-lines';
const recipe = realCatalog.recipes[0];
describe('linkTooltipText', () => {
  it('names the result a gold line will fuse into once the recipe is discovered', () => {
    const gold = { recipeCode: recipe.code, color: 'GOLD' } as const;
    expect(linkTooltipText(gold, realCatalog.recipes, new Set([recipe.code]))).toBe(
      `Sẽ ghép sau trận: ${recipe.result.name.vi}`,
    );
  });
  it('keeps an undiscovered result secret', () => {
    const gold = { recipeCode: recipe.code, color: 'GOLD' } as const;
    expect(linkTooltipText(gold, realCatalog.recipes, new Set())).toBe(
      `Sẽ ghép sau trận: ${SECRET_RESULT}`,
    );
  });
  it('says a blue line will not fuse', () => {
    const blue = { recipeCode: recipe.code, color: 'BLUE' } as const;
    expect(linkTooltipText(blue, realCatalog.recipes, new Set([recipe.code]))).toBe(
      UNFUSED_LINK_TEXT,
    );
  });
});
