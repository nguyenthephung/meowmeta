import { instanceId, realCatalog } from '../../testing/catalog-fixture';
import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../testing/replay-fixture';
import { parseBattleReplay } from '../api/battle-replay';
import { asTick, type ItemCode } from '../api/contract';
import type { ItemDef } from '../catalog/catalog-parser';
import {
  MAX_VOICES_PER_FRAME,
  chainPitchRatio,
  frameCues,
  frameVoices,
  sfxCues,
  sfxSources,
  type SfxSource,
} from './sfx-cues';

const hits = (...ticks: number[]): SfxSource[] => ticks.map((tick) => ({ tick, family: 'HIT' }));
const catalogItemOf = (code: ItemCode) => realCatalog.items.get(code);
const withoutOwnVoice = (code: ItemCode): ItemDef | undefined => {
  const def = realCatalog.items.get(code);
  return def === undefined ? undefined : { ...def, fx: undefined };
};

describe('sfxCues', () => {
  it('climbs one step per hit 1 tick apart and drops back to 0 after a 4 tick gap', () => {
    expect(sfxCues(hits(10, 11, 12, 13, 14), 0, 99).map(({ step }) => step)).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(sfxCues(hits(10, 13, 17), 0, 99).map(({ step }) => step)).toEqual([0, 1, 0]);
  });

  it('raises pitch a semitone per step and caps it at one octave', () => {
    expect(chainPitchRatio(0)).toBe(1);
    expect(chainPitchRatio(12)).toBe(2);
    expect(chainPitchRatio(20)).toBe(2);
    const steps = sfxCues(hits(...Array.from({ length: 20 }, (_, i) => i)), 0, 99);
    expect(steps.at(-1)?.pitchRatio).toBe(2);
  });

  it('chains each family on its own', () => {
    const sources: SfxSource[] = [
      { tick: 1, family: 'HIT' },
      { tick: 2, family: 'BURN' },
      { tick: 3, family: 'HIT' },
    ];
    expect(sfxCues(sources, 0, 99).map(({ family, step }) => [family, step])).toEqual([
      ['HIT', 0],
      ['BURN', 0],
      ['HIT', 1],
    ]);
  });

  it('keeps the chain from ticks before the window and returns only the window', () => {
    const cues = sfxCues(hits(10, 11, 12, 13, 14), 13, 14);
    expect(cues.map(({ tick, step }) => [tick, step])).toEqual([
      [13, 3],
      [14, 4],
    ]);
  });

  it('is pure: the same input gives the same cues', () => {
    const sources = sfxSources(goldenReplay('emo-vs-tech').events, catalogItemOf);
    expect(sfxCues(sources, 0, 226)).toEqual(sfxCues(sources, 0, 226));
  });
});

describe('sfxSources', () => {
  it('maps a crit, a miss and a block from AttackResolved', () => {
    const golden = GOLDEN_EVENTS['chaos-vs-rich'];
    const hit = golden.find((event) => event.type === 'AttackResolved');
    const ended = golden.at(-1);
    const replay = parseBattleReplay(
      replayDocument([
        golden[0],
        { ...hit, tick: 1, isCrit: true, isMissed: false, blockAbsorbed: 3 },
        { ...hit, tick: 2, isCrit: false, isMissed: true, blockAbsorbed: 0 },
        { ...ended, tick: 3, totalTicks: 3 },
      ]),
    );
    const families = sfxSources(replay.events, catalogItemOf).filter(({ tick }) => tick > 0);
    expect(families).toContainEqual({ tick: 1, family: 'CRIT' });
    expect(families).toContainEqual({ tick: 1, family: 'BLOCK' });
    expect(families.filter(({ tick }) => tick === 2)).toEqual([]);
  });
});

describe('sfxSources with an attacker the replay or the catalog does not know', () => {
  const golden = GOLDEN_EVENTS['chaos-vs-rich'];
  const hit = golden.find((event) => event.type === 'AttackResolved');
  const attackBy = (itemInstanceId: string, isMissed: boolean) =>
    parseBattleReplay(
      replayDocument([
        golden[0],
        { ...hit, tick: 4, itemInstanceId, isMissed },
        { ...golden.at(-1), tick: 5, totalTicks: 5 },
      ]),
    ).events;
  const STRANGER = 'stranger0';

  it.each([false, true])(
    'throws for an attacker outside the BattleStarted grids (missed: %s)',
    (isMissed) => {
      expect(() => sfxSources(attackBy(STRANGER, isMissed), catalogItemOf)).toThrow(
        /AttackResolved at tick 4: (LEFT|RIGHT):stranger0 is not in the BattleStarted grids/,
      );
    },
  );
  const replay = goldenReplay('chaos-vs-rich');
  const trigger = replay.events.find(
    (event) =>
      event.type === 'ItemTriggered' && realCatalog.items.get(event.itemCode) !== undefined,
  );
  if (trigger?.type !== 'ItemTriggered') throw new Error('the golden has a triggered item');
  const lacking = (code: ItemCode) => (code === trigger.itemCode ? undefined : catalogItemOf(code));
  it('throws for an attacker whose item code the catalog lacks', () => {
    const attackOnly = attackBy(trigger.itemInstanceId, false).map((event) =>
      event.type === 'AttackResolved' ? { ...event, side: trigger.side } : event,
    );
    expect(() => sfxSources(attackOnly, lacking)).toThrow(
      `AttackResolved at tick 4: ${trigger.itemCode} is not in the catalog`,
    );
  });
  it('throws for a triggered item whose item code the catalog lacks', () => {
    expect(() => sfxSources(replay.events, lacking)).toThrow(
      `ItemTriggered at tick ${trigger.tick}: ${trigger.itemCode} is not in the catalog`,
    );
  });
  it('throws for a triggered instance outside the BattleStarted grids', () => {
    const stranger = replay.events.map((event) =>
      event === trigger ? { ...trigger, itemInstanceId: instanceId(STRANGER) } : event,
    );
    expect(() => sfxSources(stranger, catalogItemOf)).toThrow(
      `ItemTriggered at tick ${trigger.tick}: ${trigger.side}:${STRANGER} is not in the BattleStarted grids`,
    );
  });
  it('gives the trigger of a Bag no cue of its own', () => {
    const bags = new Set(
      [...replay.started.leftGrid.bags, ...replay.started.rightGrid.bags].map(
        ({ bagInstanceId }) => bagInstanceId,
      ),
    );
    const bagTriggers = replay.events.filter(
      (event) => event.type === 'ItemTriggered' && bags.has(event.itemInstanceId),
    );
    expect(bagTriggers.length).toBeGreaterThan(0);
    expect(sfxSources([replay.started, ...bagTriggers], catalogItemOf)).toEqual([]);
  });
});
describe('sfxSources with item fx', () => {
  const replay = goldenReplay('emo-vs-tech');
  const sources = sfxSources(replay.events, (code) => realCatalog.items.get(code));
  it('sounds the fx.voice of each triggered item and drops the plain HIT of its attacks', () => {
    const triggers = replay.events.filter(
      (event) =>
        event.type === 'ItemTriggered' && realCatalog.items.get(event.itemCode)?.fx !== undefined,
    );
    expect(triggers.length).toBeGreaterThan(0);
    const voices = sources.filter((source) => source.family === 'ITEM');
    expect(voices).toHaveLength(triggers.length);
    for (const voice of voices) {
      if (voice.family !== 'ITEM') continue;
      expect(voice.voice).toEqual(realCatalog.items.get(voice.itemCode)?.fx?.voice);
    }
    expect(sources.some(({ family }) => family === 'HIT')).toBe(false);
    expect(sfxSources(replay.events, withoutOwnVoice).some(({ family }) => family === 'HIT')).toBe(
      true,
    );
  });
  it('chains each item voice on its own and still caps a frame at 6 voices', () => {
    const cues = sfxCues(sources, 0, 226);
    const [first] = cues.filter((cue) => cue.family === 'ITEM');
    expect(first?.step).toBe(0);
    let playedThrough = -1;
    for (let tick = 0; tick <= 226; tick += 5) {
      const next = frameCues(sources, playedThrough, {
        tick: asTick(tick),
        speed: 4,
      });
      expect(next.cues.length).toBeLessThanOrEqual(MAX_VOICES_PER_FRAME);
      playedThrough = next.playedThrough;
    }
  });
});
describe('sfxSources with material foley', () => {
  const replay = goldenReplay('emo-vs-tech');
  const sources = sfxSources(replay.events, (code) => realCatalog.items.get(code));
  const impacts = sources.flatMap((source) => (source.family === 'IMPACT' ? [source] : []));
  it('sounds one IMPACT per attack that landed, indexed by its place in the replay events', () => {
    const landed = replay.events.flatMap((event, eventIndex) =>
      event.type === 'AttackResolved' && !event.isMissed ? [{ event, eventIndex }] : [],
    );
    expect(landed.length).toBeGreaterThan(0);
    expect(impacts.map(({ tick, eventIndex }) => [tick, eventIndex])).toEqual(
      landed.map(({ event, eventIndex }) => [event.tick, eventIndex]),
    );
  });
  it('takes the material of the attacking item from the grid of its side', () => {
    const { leftGrid, rightGrid } = replay.started;
    for (const impact of impacts) {
      const attack = replay.events[impact.eventIndex];
      if (attack?.type !== 'AttackResolved') throw new Error('an IMPACT must index an attack');
      const grid = attack.side === 'LEFT' ? leftGrid : rightGrid;
      const attacker = grid.items.find(
        ({ itemInstanceId }) => itemInstanceId === attack.itemInstanceId,
      );
      if (attacker === undefined) throw new Error('the attacker is on its grid');
      expect(impact.material).toBe(realCatalog.items.get(attacker.itemCode)?.material);
    }
  });
  it('sounds no IMPACT for an attack that missed', () => {
    const golden = GOLDEN_EVENTS['chaos-vs-rich'];
    const hit = golden.find((event) => event.type === 'AttackResolved');
    const missed = parseBattleReplay(
      replayDocument([
        golden[0],
        { ...hit, tick: 1, isMissed: true },
        { ...hit, tick: 2, isMissed: false },
        { ...golden.at(-1), tick: 3, totalTicks: 3 },
      ]),
    );
    const families = sfxSources(missed.events, (code) => realCatalog.items.get(code));
    expect(families.filter(({ family }) => family === 'IMPACT').map(({ tick }) => tick)).toEqual([
      2,
    ]);
  });
  it('chains each material on its own and merges one material in one tick at 4x', () => {
    const impact = (tick: number, material: 'METAL' | 'WOOD', eventIndex: number): SfxSource => ({
      tick,
      family: 'IMPACT',
      material,
      eventIndex,
    });
    const cues = sfxCues(
      [impact(5, 'METAL', 1), impact(5, 'WOOD', 2), impact(5, 'METAL', 3), impact(6, 'METAL', 4)],
      0,
      99,
    );
    expect(cues.map(({ step }) => step)).toEqual([0, 0, 1, 2]);
    expect(frameVoices(cues.slice(0, 3), 4).map((cue) => cue.family)).toEqual(['IMPACT', 'IMPACT']);
    expect(frameVoices(cues.slice(0, 3), 1)).toHaveLength(3);
  });
});
describe('frameCues', () => {
  const frame = (tick: number, speed: 1 | 2 | 4, skippedTo?: number) => ({
    tick: asTick(tick),
    speed,
    ...(skippedTo === undefined ? {} : { skippedTo: asTick(skippedTo) }),
  });

  it('plays each tick once as the clock passes it', () => {
    const sources = hits(0, 1, 2);
    const first = frameCues(sources, -1, frame(1, 1));
    expect(first.cues.map(({ tick }) => tick)).toEqual([0, 1]);
    expect(frameCues(sources, first.playedThrough, frame(1, 1)).cues).toEqual([]);
  });

  it('plays 0 cues for the ticks a Skip jumped over', () => {
    const sources = hits(...Array.from({ length: 50 }, (_, i) => i));
    const skipped = frameCues(sources, 4, frame(49, 1, 49));
    expect(skipped).toEqual({ cues: [], playedThrough: 49 });
  });

  it('never starts more than 6 voices in a frame', () => {
    const sources = sfxSources(goldenReplay('emo-vs-tech').events, catalogItemOf);
    let playedThrough = -1;
    for (let tick = 0; tick <= 226; tick += 7) {
      const next = frameCues(sources, playedThrough, frame(tick, 1));
      expect(next.cues.length).toBeLessThanOrEqual(MAX_VOICES_PER_FRAME);
      playedThrough = next.playedThrough;
    }
  });

  it('merges cues of one family in one tick at 4x only', () => {
    const cues = sfxCues(hits(5, 5, 5), 0, 99);
    expect(frameVoices(cues, 4).length).toBe(1);
    expect(frameVoices(cues, 2).length).toBe(3);
  });
});
