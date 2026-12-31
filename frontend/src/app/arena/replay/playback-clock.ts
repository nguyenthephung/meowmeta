import type { PublicReplay } from '../../api/battle-replay';
import { allOf, asTick, type Tick } from '../../api/contract';

export type Speed = 1 | 2 | 4;
export const SPEEDS = allOf<Speed>()([1, 2, 4]);
export const MS_PER_TICK_AT_1X = 100;
export const HITSTOP_MS_PER_CRIT = 60;
export const FINISHER_MS_PER_TICK = 200;
export const FINISHER_TICKS = 3;
export const POST_END_HOLD_MS = 700;

export interface PlaybackTimeline {
  readonly lastTick: Tick;
  readonly hitstopMs: ReadonlyMap<Tick, number>;
  readonly finisherFromTick?: Tick;
  readonly postEndHoldMs?: number;
}

export type PlaybackClock =
  | {
      readonly kind: 'RUNNING';
      readonly speed: Speed;
      readonly timeline: PlaybackTimeline;
      readonly originTick: Tick;
      readonly originMs: number;
      readonly hitstopLeftAtOriginMs: number;
      readonly holdLeftAtOriginMs?: number;
    }
  | { readonly kind: 'ENDED'; readonly speed: Speed; readonly timeline: PlaybackTimeline };

export type ClockReading =
  | { readonly phase: 'PLAYING'; readonly tick: Tick }
  | { readonly phase: 'HITSTOP'; readonly tick: Tick; readonly hitstopLeftMs: number }
  | { readonly phase: 'HOLDING_END'; readonly tick: Tick; readonly holdLeftMs: number }
  | { readonly phase: 'ENDED'; readonly tick: Tick };

export function finisherFromTick(replay: PublicReplay): Tick | undefined {
  const { winner, tick } = replay.ended;
  return winner === 'DRAW' ? undefined : asTick(Math.max(1, tick - (FINISHER_TICKS - 1)));
}
export function playbackTimeline(
  replay: PublicReplay,
  { reducedMotion }: { readonly reducedMotion: boolean },
): PlaybackTimeline {
  const hitstopMs = new Map<Tick, number>();
  for (const event of replay.events) {
    if (event.type === 'AttackResolved' && event.isCrit) {
      hitstopMs.set(event.tick, (hitstopMs.get(event.tick) ?? 0) + HITSTOP_MS_PER_CRIT);
    }
  }
  const finisher = reducedMotion ? undefined : finisherFromTick(replay);
  return {
    lastTick: replay.ended.tick,
    hitstopMs,
    ...(finisher === undefined ? {} : { finisherFromTick: finisher }),
    postEndHoldMs: reducedMotion ? 0 : POST_END_HOLD_MS,
  };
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
  readonly tickMs: number;
}
function msOfTick(timeline: PlaybackTimeline, speed: Speed, tick: number): number {
  const { finisherFromTick } = timeline;
  return finisherFromTick !== undefined && tick >= finisherFromTick
    ? FINISHER_MS_PER_TICK
    : MS_PER_TICK_AT_1X / speed;
}
function locate(clock: PlaybackClock, nowMs: number): Located {
  const { lastTick, hitstopMs } = clock.timeline;
  const ended: Located = { reading: { phase: 'ENDED', tick: lastTick }, playedMs: 0, tickMs: 1 };
  if (clock.kind === 'ENDED') return ended;
  if (clock.holdLeftAtOriginMs !== undefined) {
    const elapsed = nowMs - clock.originMs;
    if (elapsed < clock.holdLeftAtOriginMs) {
      return {
        reading: {
          phase: 'HOLDING_END',
          tick: lastTick,
          holdLeftMs: clock.holdLeftAtOriginMs - elapsed,
        },
        playedMs: 0,
        tickMs: 1,
      };
    }
    return ended;
  }
  let unspentMs = nowMs - clock.originMs;
  let tickHitstopMs = clock.hitstopLeftAtOriginMs;
  for (let tick: number = clock.originTick; tick <= lastTick; tick++) {
    const tickMs = msOfTick(clock.timeline, clock.speed, tick);
    if (unspentMs < tickHitstopMs) {
      const hitstopLeftMs = tickHitstopMs - unspentMs;
      return {
        reading: { phase: 'HITSTOP', tick: asTick(tick), hitstopLeftMs },
        playedMs: 0,
        tickMs,
      };
    }
    unspentMs -= tickHitstopMs;
    if (unspentMs < tickMs) {
      return { reading: { phase: 'PLAYING', tick: asTick(tick) }, playedMs: unspentMs, tickMs };
    }
    unspentMs -= tickMs;
    tickHitstopMs = tick < lastTick ? (hitstopMs.get(asTick(tick + 1)) ?? 0) : 0;
  }
  const postEndHoldMs = clock.timeline.postEndHoldMs ?? 0;
  if (unspentMs < postEndHoldMs) {
    return {
      reading: { phase: 'HOLDING_END', tick: lastTick, holdLeftMs: postEndHoldMs - unspentMs },
      playedMs: 0,
      tickMs: 1,
    };
  }
  return ended;
}
export function readClock(clock: PlaybackClock, nowMs: number): ClockReading {
  return locate(clock, nowMs).reading;
}
export function tickProgress(clock: PlaybackClock, nowMs: number): number {
  const { playedMs, tickMs } = locate(clock, nowMs);
  return playedMs / tickMs;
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
  if (reading.phase === 'HOLDING_END') {
    return {
      kind: 'RUNNING',
      timeline: clock.timeline,
      speed,
      originTick: reading.tick,
      originMs: nowMs,
      hitstopLeftAtOriginMs: 0,
      holdLeftAtOriginMs: reading.holdLeftMs,
    };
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
