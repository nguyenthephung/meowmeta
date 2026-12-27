import type { BattleReplay } from '../../api/battle-replay';
import { allOf, asTick, type Tick } from '../../api/contract';

export type Speed = 1 | 2 | 4;
export const SPEEDS = allOf<Speed>()([1, 2, 4]);
export const MS_PER_TICK_AT_1X = 100;
export const HITSTOP_MS_PER_CRIT = 60;

export interface PlaybackTimeline {
  readonly lastTick: Tick;
  readonly hitstopMs: ReadonlyMap<Tick, number>;
}

export type PlaybackClock =
  | {
      readonly kind: 'RUNNING';
      readonly speed: Speed;
      readonly timeline: PlaybackTimeline;
      readonly originTick: Tick;
      readonly originMs: number;
      readonly hitstopLeftAtOriginMs: number;
    }
  | { readonly kind: 'ENDED'; readonly speed: Speed; readonly timeline: PlaybackTimeline };

export type ClockReading =
  | { readonly phase: 'PLAYING'; readonly tick: Tick }
  | { readonly phase: 'HITSTOP'; readonly tick: Tick; readonly hitstopLeftMs: number }
  | { readonly phase: 'ENDED'; readonly tick: Tick };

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
    hitstopLeftAtOriginMs: timeline.hitstopMs.get(originTick) ?? 0,
  };
}

interface Located {
  readonly reading: ClockReading;
  readonly playedMs: number;
}
function locate(clock: PlaybackClock, nowMs: number): Located {
  const { lastTick, hitstopMs } = clock.timeline;
  if (clock.kind === 'ENDED') return { reading: { phase: 'ENDED', tick: lastTick }, playedMs: 0 };
  const msPerTick = MS_PER_TICK_AT_1X / clock.speed;
  let unspentMs = nowMs - clock.originMs;
  let tickHitstopMs = clock.hitstopLeftAtOriginMs;
  for (let tick: number = clock.originTick; tick <= lastTick; tick++) {
    if (unspentMs < tickHitstopMs) {
      const hitstopLeftMs = tickHitstopMs - unspentMs;
      return { reading: { phase: 'HITSTOP', tick: asTick(tick), hitstopLeftMs }, playedMs: 0 };
    }
    unspentMs -= tickHitstopMs;
    if (unspentMs < msPerTick) {
      return { reading: { phase: 'PLAYING', tick: asTick(tick) }, playedMs: unspentMs };
    }
    unspentMs -= msPerTick;
    tickHitstopMs = tick < lastTick ? (hitstopMs.get(asTick(tick + 1)) ?? 0) : 0;
  }
  return { reading: { phase: 'ENDED', tick: lastTick }, playedMs: 0 };
}
export function readClock(clock: PlaybackClock, nowMs: number): ClockReading {
  return locate(clock, nowMs).reading;
}
/** Share in `[0, 1)` of the shown tick already played; `0` while held by a hitstop and once ended. */
export function tickProgress(clock: PlaybackClock, nowMs: number): number {
  return locate(clock, nowMs).playedMs / (MS_PER_TICK_AT_1X / clock.speed);
}
export function tickAt(clock: PlaybackClock, nowMs: number): Tick {
  return readClock(clock, nowMs).tick;
}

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
    hitstopLeftAtOriginMs: reading.phase === 'HITSTOP' ? reading.hitstopLeftMs : 0,
  };
}

export function skip(clock: PlaybackClock): PlaybackClock {
  return { kind: 'ENDED', speed: clock.speed, timeline: clock.timeline };
}
