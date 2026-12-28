import { catalogItem, itemCode, realCatalog } from '../../../testing/catalog-fixture';
import { recipeHint } from './recipe-hint';

const recipes = realCatalog.recipes;

describe('recipeHint', () => {
  it('names the owned Pop Cat for a Bird Eye Chili offer (recipe index 0)', () => {
    const owned = [itemCode('POP_CAT'), itemCode('HONEYCOMB_SANDAL')];
    expect(recipeHint(itemCode('BIRD_EYE_CHILI'), owned, recipes)).toBe('POP_CAT');
  });

  it('works from the secondary side and counts a Storage Box item like a grid item', () => {
    expect(recipeHint(itemCode('POP_CAT'), [itemCode('BIRD_EYE_CHILI')], recipes)).toBe(
      'BIRD_EYE_CHILI',
    );
  });

  it('follows recipe order, not owned order, when the offer fits several owned ingredients', () => {
    const chili = catalogItem('BIRD_EYE_CHILI');
    const popCat = { primary: catalogItem('POP_CAT'), secondary: chili };
    const bananaCat = { primary: catalogItem('BANANA_CAT'), secondary: chili };
    const owned = [itemCode('BANANA_CAT'), itemCode('POP_CAT')];
    expect(recipeHint(chili.code, owned, [popCat, bananaCat])).toBe('POP_CAT');
    expect(recipeHint(chili.code, owned, [bananaCat, popCat])).toBe('BANANA_CAT');
  });

  it('hints nothing when the owned pieces miss the other ingredient', () => {
    expect(recipeHint(itemCode('BIRD_EYE_CHILI'), [itemCode('BANANA_CAT')], recipes)).toBe(
      undefined,
    );
  });

  it('hints nothing for an offer in no recipe', () => {
    expect(recipeHint(itemCode('DRIED_FISH'), [itemCode('POP_CAT')], recipes)).toBeUndefined();
  });
});
