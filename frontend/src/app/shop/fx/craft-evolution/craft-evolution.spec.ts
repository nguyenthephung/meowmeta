import { instanceId, realCatalog } from '../../../../testing/catalog-fixture';
import { chaosRun } from '../../../../testing/run-fixture';
import { parseBattleReplay, type BattleReplay } from '../../../api/battle-replay';
import { GOLDEN_EVENTS, replayDocument } from '../../../../testing/replay-fixture';
import { backpackView } from '../../backpack-grid/backpack-view';
import {
  EVOLUTION,
  EVOLUTION_FLASH,
  EVOLUTION_WHITE,
  craftEvolutions,
  evolutionColourKeyframes,
  evolutionSlideKeyframes,
  evolutionSpinKeyframes,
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
  it('slides 0–250, flashes 250–430, spins 430–730, colours 730–790, banners 790–1190', () => {
    expect(EVOLUTION).toEqual({
      slide: { startMs: 0, durationMs: 250 },
      flash: { startMs: 250, durationMs: 180 },
      spin: { startMs: 430, durationMs: 300 },
      colour: { startMs: 730, durationMs: 60 },
      banner: { startMs: 790, durationMs: 400 },
    });
  });
  it('ends within 800ms for a known recipe and within 1200ms with the new-recipe banner', () => {
    expect(evolutionTotalMs(false)).toBe(790);
    expect(evolutionTotalMs(false)).toBeLessThanOrEqual(800);
    expect(evolutionTotalMs(true)).toBe(1190);
    expect(evolutionTotalMs(true)).toBeLessThanOrEqual(1200);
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
  it('flashes Endesga white twice for 60ms each with a 60ms gap and no blur', () => {
    expect(EVOLUTION_WHITE).toBe('#ffffff');
    expect(
      EVOLUTION_FLASH.map(({ offset, opacity }) => [
        Number(offset) * EVOLUTION.flash.durationMs,
        opacity,
      ]),
    ).toEqual([
      [0, 1],
      [60, 0],
      [120, 1],
      [180, 1],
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
