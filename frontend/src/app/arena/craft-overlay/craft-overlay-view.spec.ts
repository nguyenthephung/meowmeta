import { realCatalog } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay } from '../../api/battle-replay';
import { craftLines } from './craft-overlay-view';

const crafted = parseBattleReplay(
  replayDocument(GOLDEN_EVENTS['chaos-vs-rich'], {
    crafted: [
      {
        recipeCode: 'POP_CAT_FLAMETHROWER',
        resultInstanceId: 'crafted1',
        resultItemCode: 'POP_CAT_FLAMETHROWER',
        placedIn: 'GRID',
      },
      {
        recipeCode: 'POP_CAT_FLAMETHROWER',
        resultInstanceId: 'crafted2',
        resultItemCode: 'POP_CAT_FLAMETHROWER',
        placedIn: 'STORAGE',
      },
    ],
  }),
).crafted;

describe('craftLines', () => {
  it('names each crafted item from the catalog and says where it went, in reply order', () => {
    expect(craftLines(crafted, realCatalog)).toEqual([
      {
        instanceId: 'crafted1',
        itemCode: 'POP_CAT_FLAMETHROWER',
        name: 'Pop Cat Phun Lửa',
        sprite: 'assets/sprites/POP_CAT_FLAMETHROWER.webp',
        placedIn: 'GRID',
        placedInText: 'Balo',
      },
      {
        instanceId: 'crafted2',
        itemCode: 'POP_CAT_FLAMETHROWER',
        name: 'Pop Cat Phun Lửa',
        sprite: 'assets/sprites/POP_CAT_FLAMETHROWER.webp',
        placedIn: 'STORAGE',
        placedInText: 'Sọt cất đồ',
      },
    ]);
  });

  it('has no line when nothing was crafted', () => {
    expect(craftLines([], realCatalog)).toEqual([]);
  });
});
