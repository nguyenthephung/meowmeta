import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay } from '../../api/battle-replay';
import { asTick, type Tick } from '../../api/contract';
import {
  FINISHER_MS_PER_TICK,
  HITSTOP_MS_PER_CRIT,
  POST_END_HOLD_MS,
  SPEEDS,
  hasEnded,
  playbackTimeline,
  readClock,
  skip,
  startClock,
  tickAt,
  tickProgress,
  withSpeed,
  type PlaybackTimeline,
} from './playback-clock';

const PLAIN: PlaybackTimeline = { lastTick: asTick(90), hitstopMs: new Map() };
const FINISHER_FROM_88: PlaybackTimeline = {
  lastTick: asTick(90),
  hitstopMs: new Map<Tick, number>([[asTick(89), HITSTOP_MS_PER_CRIT]]),
  finisherFromTick: asTick(88),
};
const FULL_MOTION = { reducedMotion: false };
const CRITS_AT_3: PlaybackTimeline = {
  lastTick: asTick(90),
  hitstopMs: new Map<Tick, number>([[asTick(3), 2 * HITSTOP_MS_PER_CRIT]]),
};

describe('playback clock', () => {
  it('advances one tick every 100ms at 1x, 50ms at 2x and 25ms at 4x', () => {
    const clock = startClock(PLAIN, 1000);
    expect([1000, 1099, 1100, 1350].map((ms) => tickAt(clock, ms))).toEqual([0, 0, 1, 3]);
    const at2x = withSpeed(startClock(PLAIN, 0), 2, 0);
    expect([49, 50, 175].map((ms) => tickAt(at2x, ms))).toEqual([0, 1, 3]);
    const at4x = withSpeed(startClock(PLAIN, 0), 4, 0);
    expect([24, 25, 100].map((ms) => tickAt(at4x, ms))).toEqual([0, 1, 4]);
  });

  it('keeps the shown tick when the speed changes', () => {
    const at1x = startClock(PLAIN, 0);
    expect(tickAt(at1x, 350)).toBe(3);
    const at4x = withSpeed(at1x, 4, 350);
    expect(at4x.speed).toBe(4);
    expect(tickAt(at4x, 350)).toBe(3);
    expect(tickAt(at4x, 375)).toBe(4);
    const at2x = withSpeed(at4x, 2, 400);
    expect(tickAt(at2x, 400)).toBe(5);
    expect(tickAt(at2x, 450)).toBe(6);
  });

  it('stops on the last tick and ends once it has run past it', () => {
    const clock = startClock(PLAIN, 0);
    expect(tickAt(clock, 9000)).toBe(90);
    expect(hasEnded(clock, 9099)).toBe(false);
    expect(tickAt(clock, 9100)).toBe(90);
    expect(hasEnded(clock, 9100)).toBe(true);
  });

  it('stays ended when the speed changes after the end', () => {
    const ended = withSpeed(startClock(PLAIN, 0), 2, 9500);
    expect(hasEnded(ended, 9500)).toBe(true);
    expect(tickAt(ended, 9500)).toBe(90);
  });

  it('skips straight to the last tick at any speed', () => {
    const skipped = skip(withSpeed(startClock(PLAIN, 0), 4, 100));
    expect(tickAt(skipped, 100)).toBe(90);
    expect(hasEnded(skipped, 100)).toBe(true);
    expect(skipped.speed).toBe(4);
  });

  it('reads how far the shown tick has played, scaled by the speed', () => {
    const at1x = startClock(PLAIN, 0);
    expect([0, 25, 50, 99, 100, 150].map((ms) => tickProgress(at1x, ms))).toEqual([
      0, 0.25, 0.5, 0.99, 0, 0.5,
    ]);
    const at4x = withSpeed(startClock(PLAIN, 0), 4, 0);
    expect([0, 10, 25, 30].map((ms) => tickProgress(at4x, ms))).toEqual([0, 0.4, 0, 0.2]);
    expect(tickProgress(skip(at1x), 300)).toBe(0);
    expect(tickProgress(at1x, 9500)).toBe(0);
  });
  it('holds the progress of a crit tick at 0 for the whole hitstop', () => {
    const clock = startClock(CRITS_AT_3, 0);
    expect([300, 360, 419, 420, 470].map((ms) => tickProgress(clock, ms))).toEqual([
      0, 0, 0, 0, 0.5,
    ]);
  });
  describe('hitstop', () => {
    it.each(SPEEDS)('holds a crit tick 60ms per crit of real time at %sx', (speed) => {
      const msPerTick = 100 / speed;
      const clock = withSpeed(startClock(CRITS_AT_3, 0), speed, 0);
      const reachesCrit = 3 * msPerTick;
      const hitstopEnds = reachesCrit + 2 * HITSTOP_MS_PER_CRIT;
      expect(readClock(clock, reachesCrit - 1)).toEqual({ phase: 'PLAYING', tick: 2 });
      expect(readClock(clock, reachesCrit)).toEqual({
        phase: 'HITSTOP',
        tick: 3,
        hitstopLeftMs: 120,
      });
      expect(readClock(clock, hitstopEnds - 1)).toEqual({
        phase: 'HITSTOP',
        tick: 3,
        hitstopLeftMs: 1,
      });
      expect(readClock(clock, hitstopEnds)).toEqual({ phase: 'PLAYING', tick: 3 });
      expect(tickAt(clock, hitstopEnds + msPerTick - 1)).toBe(3);
      expect(tickAt(clock, hitstopEnds + msPerTick)).toBe(4);
    });

    it('keeps the hitstop left, not a new one, when the speed changes mid-hitstop', () => {
      const at4x = withSpeed(startClock(CRITS_AT_3, 0), 4, 340);
      expect(readClock(at4x, 340)).toEqual({ phase: 'HITSTOP', tick: 3, hitstopLeftMs: 80 });
      expect(readClock(at4x, 420)).toEqual({ phase: 'PLAYING', tick: 3 });
      expect(tickAt(at4x, 445)).toBe(4);
    });

    it('does not hold again when the speed changes after the hitstop', () => {
      const at2x = withSpeed(startClock(CRITS_AT_3, 0), 2, 430);
      expect(readClock(at2x, 430)).toEqual({ phase: 'PLAYING', tick: 3 });
      expect(tickAt(at2x, 480)).toBe(4);
    });

    it('drops the remaining hitstop on Skip', () => {
      const skipped = skip(startClock(CRITS_AT_3, 0));
      expect(readClock(skipped, 310)).toEqual({ phase: 'ENDED', tick: 90 });
    });

    it('pushes the end of the replay back by every hitstop', () => {
      const clock = startClock(CRITS_AT_3, 0);
      expect(hasEnded(clock, 9100 + 119)).toBe(false);
      expect(hasEnded(clock, 9100 + 120)).toBe(true);
    });
  });

  describe('playbackTimeline', () => {
    it('has no hitstop for a replay without crits', () => {
      const timeline = playbackTimeline(goldenReplay('emo-vs-tech'), FULL_MOTION);
      expect(timeline.lastTick).toBe(240);
      expect(timeline.hitstopMs.size).toBe(0);
    });

    it('adds 60ms for every crit of a tick', () => {
      const golden = GOLDEN_EVENTS['chaos-vs-rich'];
      const ended = golden.at(-1);
      const hit = golden.find((event) => event.type === 'AttackResolved');
      const replay = parseBattleReplay(
        replayDocument([
          golden[0],
          { ...hit, tick: 4, isCrit: true },
          { ...hit, tick: 4, isCrit: true },
          { ...hit, tick: 6, isCrit: false },
          { ...hit, tick: 7, isCrit: true },
          { ...ended, tick: 10, totalTicks: 10 },
        ]),
      );
      expect([...playbackTimeline(replay, FULL_MOTION).hitstopMs]).toEqual([
        [4, 120],
        [7, 60],
      ]);
    });
    it('starts the Finisher 2 ticks before the end of a won battle unless motion is reduced', () => {
      expect(playbackTimeline(goldenReplay('emo-vs-tech'), FULL_MOTION).finisherFromTick).toBe(238);
      expect(
        playbackTimeline(goldenReplay('emo-vs-tech'), { reducedMotion: true }).finisherFromTick,
      ).toBeUndefined();
    });
    it('has no Finisher for a draw', () => {
      const golden = GOLDEN_EVENTS['chaos-vs-rich'];
      const ended = golden.at(-1);
      const replay = parseBattleReplay(
        replayDocument([golden[0], { ...ended, tick: 10, totalTicks: 10, winner: 'DRAW' }]),
      );
      expect(playbackTimeline(replay, FULL_MOTION).finisherFromTick).toBeUndefined();
    });
  });
  describe('Finisher', () => {
    it('plays each of the last 3 ticks for 200ms real time at every speed, crits still hold 60ms', () => {
      for (const speed of SPEEDS) {
        const clock = withSpeed(startClock(FINISHER_FROM_88, 0), speed, 0);
        const finisherStartMs = (88 * 100) / speed;
        expect(tickAt(clock, finisherStartMs - 1)).toBe(87);
        expect(tickAt(clock, finisherStartMs)).toBe(88);
        expect(tickProgress(clock, finisherStartMs + FINISHER_MS_PER_TICK / 2)).toBe(0.5);
        const totalMs = 3 * FINISHER_MS_PER_TICK + HITSTOP_MS_PER_CRIT;
        expect(hasEnded(clock, finisherStartMs + totalMs - 1)).toBe(false);
        expect(hasEnded(clock, finisherStartMs + totalMs)).toBe(true);
      }
    });
    it('is dropped by Skip', () => {
      const clock = skip(startClock(FINISHER_FROM_88, 0));
      expect(readClock(clock, 0)).toEqual({ phase: 'ENDED', tick: 90 });
    });
  });

  describe('post-KO hold', () => {
    const WITH_HOLD: PlaybackTimeline = {
      lastTick: asTick(10),
      hitstopMs: new Map(),
      postEndHoldMs: POST_END_HOLD_MS,
    };

    it('holds at lastTick in HOLDING_END for 700ms before ENDED', () => {
      const clock = startClock(WITH_HOLD, 0);
      expect(readClock(clock, 1099)).toEqual({ phase: 'PLAYING', tick: 10 });
      expect(readClock(clock, 1100)).toEqual({
        phase: 'HOLDING_END',
        tick: 10,
        holdLeftMs: POST_END_HOLD_MS,
      });
      expect(readClock(clock, 1100 + POST_END_HOLD_MS - 1)).toEqual({
        phase: 'HOLDING_END',
        tick: 10,
        holdLeftMs: 1,
      });
      expect(hasEnded(clock, 1100 + POST_END_HOLD_MS - 1)).toBe(false);
      expect(readClock(clock, 1100 + POST_END_HOLD_MS)).toEqual({ phase: 'ENDED', tick: 10 });
    });

    it('preserves remaining hold time if speed changes during HOLDING_END', () => {
      const clock = withSpeed(startClock(WITH_HOLD, 0), 4, 1300);
      expect(readClock(clock, 1300)).toEqual({
        phase: 'HOLDING_END',
        tick: 10,
        holdLeftMs: POST_END_HOLD_MS - 200,
      });
      expect(hasEnded(clock, 1100 + POST_END_HOLD_MS - 1)).toBe(false);
      expect(readClock(clock, 1100 + POST_END_HOLD_MS)).toEqual({ phase: 'ENDED', tick: 10 });
    });

    it('is 0ms when reducedMotion is true and skipped immediately on Skip', () => {
      expect(playbackTimeline(goldenReplay('emo-vs-tech'), FULL_MOTION).postEndHoldMs).toBe(
        POST_END_HOLD_MS,
      );
      expect(
        playbackTimeline(goldenReplay('emo-vs-tech'), { reducedMotion: true }).postEndHoldMs,
      ).toBe(0);
      expect(readClock(skip(startClock(WITH_HOLD, 0)), 1200)).toEqual({
        phase: 'ENDED',
        tick: 10,
      });
    });
  });
});
