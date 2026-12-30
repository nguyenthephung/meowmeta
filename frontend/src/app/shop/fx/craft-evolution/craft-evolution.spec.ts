import { instanceId, realCatalog } from '../../../../testing/catalog-fixture';
import { chaosRun } from '../../../../testing/run-fixture';
import { parseBattleReplay, type BattleReplay } from '../../../api/battle-replay';
import { GOLDEN_EVENTS, replayDocument } from '../../../../testing/replay-fixture';
import { backpackView } from '../../backpack-grid/backpack-view';
import type { RecipeCode } from '../../discovered-recipes';
import {
  EVOLUTION,
  EVOLUTION_WHITE,
  craftEvolutions,
  evolutionColourKeyframes,
  evolutionFlashKeyframes,
  evolutionSlideKeyframes,
  evolutionSpinKeyframes,
  evolutionTimeline,
  evolutionTotalMs,
} from './craft-evolution';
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
const translateOf = (frame: Keyframe) =>
  String(frame['transform'])
    .match(/-?\d+(\.\d+)?/g)
    ?.map(Number) ?? [];
describe('craftEvolutions', () => {
  it('silhouettes both ingredients at their pre-battle sprites and aims them at the result anchor', () => {
    const after = chaosRun({
      items: [
        { id: 'flame001', code: 'POP_CAT_FLAMETHROWER', x: 6, y: 2 },
        { id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 },
      ],
    }).backpack;
    const sprites = new Map(
      backpackView(before, realCatalog).items.map((item) => [item.id, item.sprite]),
    );
    const result = backpackView(after, realCatalog).items.find(
      ({ code }) => code === 'POP_CAT_FLAMETHROWER',
    );
    const [evolution, ...rest] = craftEvolutions(before, after, crafted('GRID'), realCatalog);
    expect(rest).toEqual([]);
    expect(evolution.recipeCode).toBe('POP_CAT_FLAMETHROWER');
    expect(evolution.ghosts.map(({ sprite }) => sprite)).toEqual([
      sprites.get(instanceId(LINK.primaryInstanceId)),
      sprites.get(instanceId(LINK.secondaryInstanceId)),
    ]);
    expect(evolution.ghosts.map(({ centre }) => centre)).toEqual([
      { x: 6 * 64 + 32, y: 2 * 64 + 64 },
      { x: 5 * 64 + 32, y: 2 * 64 + 32 },
    ]);
    expect(evolution.target).toEqual({
      kind: 'GRID',
      anchor: { x: 6, y: 2 },
      centre: { x: 416, y: 192 },
      cell: { left: 384, top: 128, width: 64, height: 128 },
      sprite: result?.sprite,
    });
  });
  it('aims at the Storage Box entry when the result was placed in storage', () => {
    const after = chaosRun({
      items: [{ id: 'item0002', code: 'HONEYCOMB_SANDAL', x: 7, y: 2 }],
      storage: [{ id: 'flame001', code: 'POP_CAT_FLAMETHROWER' }],
    }).backpack;
    const [evolution] = craftEvolutions(before, after, crafted('STORAGE'), realCatalog);
    expect(evolution.target).toEqual({ kind: 'STORAGE', instanceId: 'flame001' });
    expect(evolution.ghosts).toHaveLength(2);
  });
  it('plays nothing when the battle crafted nothing', () => {
    expect(craftEvolutions(before, before, [], realCatalog)).toEqual([]);
  });
});
describe('evolution timeline (GDD 7.1.1 "Tiến hóa Auto-Craft")', () => {
  type Span = readonly [number, number];
  const span = ({ startMs, durationMs }: { startMs: number; durationMs: number }): Span => [
    startMs,
    startMs + durationMs,
  ];
  const flashSpans = (flash: Parameters<typeof evolutionFlashKeyframes>[0]) => {
    const at = evolutionFlashKeyframes(flash).map(
      ({ offset }) => flash.startMs + Number(offset) * flash.durationMs,
    );
    return { white: [at[0], at[1]], off: [at[1], at[2]], whiteAgain: [at[2], at[3]] };
  };
  it('runs a first craft: slide 0–231, white 231–287, off 287–342, white 342–397, spin 397–675, colour 675–730, banner 730–1100', () => {
    const { slide, flash, spin, colour, banner } = EVOLUTION.FIRST_CRAFT;
    expect([slide, spin, colour, banner].map(span)).toEqual([
      [0, 231],
      [397, 675],
      [675, 730],
      [730, 1100],
    ]);
    expect(flashSpans(flash)).toEqual({
      white: [231, 287],
      off: [287, 342],
      whiteAgain: [342, 397],
    });
  });
  it('runs a known craft: slide 0–222, white 222–275, off 275–328, white 328–381, spin 381–647, colour 647–700, no banner', () => {
    const { slide, flash, spin, colour } = EVOLUTION.KNOWN_CRAFT;
    expect([slide, spin, colour].map(span)).toEqual([
      [0, 222],
      [381, 647],
      [647, 700],
    ]);
    expect(flashSpans(flash)).toEqual({
      white: [222, 275],
      off: [275, 328],
      whiteAgain: [328, 381],
    });
    expect(EVOLUTION.KNOWN_CRAFT).not.toHaveProperty('banner');
  });
  it('ends 100ms inside each budget: 1100ms of 1200 with the banner, 700ms of 800 without', () => {
    expect(evolutionTotalMs(true)).toBe(1100);
    expect(evolutionTotalMs(false)).toBe(700);
  });
  it('plays every craft on the first-craft timeline when at least one of them is a first craft', () => {
    const known: { readonly recipeCode: RecipeCode } = { recipeCode: 'TYCOON_BELUGA' };
    const first: { readonly recipeCode: RecipeCode } = { recipeCode: 'POP_CAT_FLAMETHROWER' };
    expect(evolutionTimeline([known, first], [first.recipeCode])).toBe(EVOLUTION.FIRST_CRAFT);
    expect(evolutionTimeline([known, first], [])).toBe(EVOLUTION.KNOWN_CRAFT);
    expect(evolutionTimeline([known], [first.recipeCode])).toBe(EVOLUTION.KNOWN_CRAFT);
  });
  it('slides in 8 steps of whole pixels from 0 to the target', () => {
    const frames = evolutionSlideKeyframes({ x: 37, y: -21 });
    expect(frames).toHaveLength(9);
    expect(translateOf(frames[0])).toEqual([0, 0]);
    expect(translateOf(frames[8])).toEqual([37, -21]);
    for (const frame of frames) {
      expect(translateOf(frame).every(Number.isInteger)).toBe(true);
      expect(frame['offset']).toBeTypeOf('number');
    }
  });
  it('flashes Endesga white, off, white again with no blur', () => {
    expect(EVOLUTION_WHITE).toBe('#ffffff');
    expect(
      evolutionFlashKeyframes(EVOLUTION.FIRST_CRAFT.flash).map(({ opacity, filter }) => [
        opacity,
        filter,
      ]),
    ).toEqual([
      [1, undefined],
      [0, undefined],
      [1, undefined],
      [1, undefined],
    ]);
  });
  it('spins rotateY 0 → 360° and scales 0 → 1.15 → 1 in 12 steps of a black silhouette', () => {
    const frames = evolutionSpinKeyframes();
    expect(frames).toHaveLength(13);
    expect(frames[0]['transform']).toBe('perspective(600px) rotateY(0deg) scale(0)');
    expect(frames[6]['transform']).toBe('perspective(600px) rotateY(180deg) scale(1.15)');
    expect(frames[12]['transform']).toBe('perspective(600px) rotateY(360deg) scale(1)');
    for (const frame of frames.slice(0, -1)) expect(frame['easing']).toBe('steps(1, end)');
    const colour = evolutionColourKeyframes();
    expect(colour[0]['filter']).toBe('brightness(0)');
    expect(colour.at(-1)?.['filter']).toBe('none');
    for (const frame of [...frames, ...colour])
      expect(String(frame['filter'] ?? '')).not.toMatch(/blur/);
  });
});
