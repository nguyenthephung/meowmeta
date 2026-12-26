import type { BattleReplay } from '../../api/battle-replay';
import { allOf, asTick, type Tick } from '../../api/contract';

export type Speed = 1 | 2 | 4;
export const SPEEDS = allOf<Speed>()([1, 2, 4]);
export const MS_PER_TICK_AT_1X = 100;
export const HITSTOP_MS_PER_CRIT = 60;

/** What the clock plays: its last tick and the real-time hitstop held on each tick. */
export interface PlaybackTimeline {
  readonly lastTick: Tick;
  readonly hitstopMs: ReadonlyMap<Tick, number>;
}

/**
 * Replay clock in real milliseconds (GDD 7.1 "Nhịp phát", STATECHART section 5). At speed `s` one tick lasts
 * `100 / s` ms, and a tick with crits first holds for its hitstop, the same real time at every speed. A running clock
 * counts from `originTick` at `originMs` with `originHitstopMs` left on that tick, so a speed change re-anchors it at
 * the tick it shows without replaying the hitstop already held. An ended clock (run past `lastTick`, or skipped) stays
 * on `lastTick`.
 */
export type PlaybackClock =
  | {
      readonly kind: 'RUNNING';
      readonly speed: Speed;
      readonly timeline: PlaybackTimeline;
      readonly originTick: Tick;
      readonly originMs: number;
      readonly originHitstopMs: number;
    }
  | { readonly kind: 'ENDED'; readonly speed: Speed; readonly timeline: PlaybackTimeline };

export type ClockReading =
  | { readonly phase: 'PLAYING'; readonly tick: Tick }
  | { readonly phase: 'HITSTOP'; readonly tick: Tick; readonly hitstopLeftMs: number }
  | { readonly phase: 'ENDED'; readonly tick: Tick };

/** `60ms` of hitstop per `AttackResolved` with `isCrit: true`, summed per tick. */
export function playbackTimeline(replay: BattleReplay): PlaybackTimeline {
  const hitstopMs = new Map<Tick, number>();
  for (const event of replay.events) {
    if (event.type === 'AttackResolved' && event.isCrit) {
      hitstopMs.set(event.tick, (hitstopMs.get(event.tick) ?? 0) + HITSTOP_MS_PER_CRIT);
    }
  }
  return { lastTick: replay.ended.tick, hitstopMs };
}

export function startClock(timeline: PlaybackTimeline, nowMs: number): PlaybackClock {
  const originTick = asTick(0);
  return {
    kind: 'RUNNING',
    speed: 1,
    timeline,
    originTick,
    originMs: nowMs,
    originHitstopMs: timeline.hitstopMs.get(originTick) ?? 0,
  };
}

export function readClock(clock: PlaybackClock, nowMs: number): ClockReading {
  const { lastTick, hitstopMs } = clock.timeline;
  if (clock.kind === 'ENDED') return { phase: 'ENDED', tick: lastTick };
  const msPerTick = MS_PER_TICK_AT_1X / clock.speed;
  let left = nowMs - clock.originMs;
  let hitstop = clock.originHitstopMs;
  for (let tick: number = clock.originTick; tick <= lastTick; tick++) {
    if (left < hitstop) {
      return { phase: 'HITSTOP', tick: asTick(tick), hitstopLeftMs: hitstop - left };
    }
    left -= hitstop;
    if (left < msPerTick) return { phase: 'PLAYING', tick: asTick(tick) };
    left -= msPerTick;
    hitstop = tick < lastTick ? (hitstopMs.get(asTick(tick + 1)) ?? 0) : 0;
  }
  return { phase: 'ENDED', tick: lastTick };
}

/** The tick shown at `nowMs`: the running count capped at `lastTick`. */
export function tickAt(clock: PlaybackClock, nowMs: number): Tick {
  return readClock(clock, nowMs).tick;
}

/** True once the clock has run past `lastTick` (its last tick shown for its whole hitstop and tick) or was skipped. */
export function hasEnded(clock: PlaybackClock, nowMs: number): boolean {
  return readClock(clock, nowMs).phase === 'ENDED';
}

export function withSpeed(clock: PlaybackClock, speed: Speed, nowMs: number): PlaybackClock {
  const reading = readClock(clock, nowMs);
  if (clock.kind === 'ENDED' || reading.phase === 'ENDED') {
    return { kind: 'ENDED', speed, timeline: clock.timeline };
  }
  return {
    kind: 'RUNNING',
    timeline: clock.timeline,
    speed,
    originTick: reading.tick,
    originMs: nowMs,
    originHitstopMs: reading.phase === 'HITSTOP' ? reading.hitstopLeftMs : 0,
  };
}

/** Jumps to the end of the replay; the hitstop left on the shown tick and on the skipped ticks is dropped. */
export function skip(clock: PlaybackClock): PlaybackClock {
  return { kind: 'ENDED', speed: clock.speed, timeline: clock.timeline };
}
