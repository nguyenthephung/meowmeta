import { instanceId, realCatalog } from '../../../../testing/catalog-fixture';
import { chaosRun } from '../../../../testing/run-fixture';
import { parseBattleReplay, type BattleReplay } from '../../../api/battle-replay';
import { GOLDEN_EVENTS, replayDocument } from '../../../../testing/replay-fixture';
import { backpackView } from '../../backpack-grid/backpack-view';
import {
  CRAFT_FLASH,
  CRAFT_IMPACT,
  CRAFT_POP,
  CRAFT_SLIDE,
  CRAFT_TOTAL_MS,
  WHITE_FILTER,
  craftBursts,
} from './craft-burst';
const LINK = {
  recipeCode: 'POP_CAT_FLAMETHROWER',
  primaryInstanceId: 'item0001',
  secondaryInstanceId: 'chili001',
  color: 'GOLD',
  locked: false,
};
const before = chaosRun({
  items: [
    { id: 'item0001', code: 'POP_CAT', x: 6, y: 2 },
    { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
    { id: 'chili001', code: 'BIRD_EYE_CHILI', x: 5, y: 2 },
  ],
  recipeLinks: [LINK],
}).backpack;
function crafted(placedIn: 'GRID' | 'STORAGE'): BattleReplay['crafted'] {
  return parseBattleReplay(
    replayDocument(GOLDEN_EVENTS['chaos-vs-rich'], {
      crafted: [
        {
          recipeCode: 'POP_CAT_FLAMETHROWER',
          resultInstanceId: 'flame001',
          resultItemCode: 'POP_CAT_FLAMETHROWER',
          placedIn,
        },
      ],
    }),
  ).crafted;
}
describe('craftBursts', () => {
  it('ghosts both ingredients at their pre-battle sprites and aims them at the result anchor', () => {
    const after = chaosRun({
      items: [
        { id: 'flame001', code: 'POP_CAT_FLAMETHROWER', x: 6, y: 2 },
        { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
      ],
    }).backpack;
    const sprites = new Map(
      backpackView(before, realCatalog).items.map((item) => [item.id, item.sprite]),
    );
    const [burst, ...rest] = craftBursts(before, after, crafted('GRID'), realCatalog);
    expect(rest).toEqual([]);
    expect(burst.ghosts.map(({ sprite }) => sprite)).toEqual([
      sprites.get(instanceId(LINK.primaryInstanceId)),
      sprites.get(instanceId(LINK.secondaryInstanceId)),
    ]);
    expect(burst.ghosts.map(({ centre }) => centre)).toEqual([
      { x: 6 * 64 + 32, y: 2 * 64 + 64 },
      { x: 5 * 64 + 32, y: 2 * 64 + 32 },
    ]);
    expect(burst.target).toEqual({
      kind: 'GRID',
      anchor: { x: 6, y: 2 },
      centre: { x: 416, y: 192 },
    });
  });
  it('aims at the Storage Box entry when the result was placed in storage', () => {
    const after = chaosRun({
      items: [{ id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 }],
      storage: [{ id: 'flame001', code: 'POP_CAT_FLAMETHROWER' }],
    }).backpack;
    const [burst] = craftBursts(before, after, crafted('STORAGE'), realCatalog);
    expect(burst.target).toEqual({ kind: 'STORAGE', instanceId: 'flame001' });
    expect(burst.ghosts).toHaveLength(2);
  });
  it('plays nothing when the battle crafted nothing', () => {
    expect(craftBursts(before, before, [], realCatalog)).toEqual([]);
  });
});
describe('craft burst timing', () => {
  it('flashes white twice for 60ms each, with no blur', () => {
    expect(CRAFT_FLASH.durationMs).toBe(180);
    expect(CRAFT_FLASH.keyframes.map(({ filter }) => filter)).toEqual([
      WHITE_FILTER,
      'none',
      WHITE_FILTER,
      WHITE_FILTER,
    ]);
    expect(CRAFT_FLASH.keyframes.map(({ offset }) => offset * CRAFT_FLASH.durationMs)).toEqual([
      0, 60, 120, 180,
    ]);
    expect(WHITE_FILTER).not.toMatch(/blur/);
  });
  it('slides for 250ms after the flash, sparks, then pops the result 0 → 1.15 → 1 in 200ms', () => {
    expect(CRAFT_SLIDE).toEqual({ delayMs: 180, durationMs: 250 });
    expect(CRAFT_IMPACT.delayMs).toBe(CRAFT_SLIDE.delayMs + CRAFT_SLIDE.durationMs);
    expect(CRAFT_POP.delayMs).toBe(CRAFT_IMPACT.delayMs);
    expect(CRAFT_POP.durationMs).toBe(200);
    expect(CRAFT_POP.keyframes.map(({ transform }) => transform)).toEqual([
      'scale(0)',
      'scale(1.15)',
      'scale(1)',
    ]);
    expect(CRAFT_TOTAL_MS).toBe(630);
    expect(CRAFT_TOTAL_MS).toBeLessThanOrEqual(800);
  });
});
