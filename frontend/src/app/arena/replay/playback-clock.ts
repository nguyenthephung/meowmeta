import { allOf, asTick, type Tick } from '../../api/contract';

export type Speed = 1 | 2 | 4;
export const SPEEDS = allOf<Speed>()([1, 2, 4]);
export const MS_PER_TICK_AT_1X = 100;

/**
 * Replay clock in real milliseconds (GDD 7.1 "Nhịp phát"): at speed `s` one tick lasts `100 / s` ms. A running clock
 * counts from `originTick` at `originMs`, so a speed change re-anchors it at the tick it shows. An ended clock (run past
 * `lastTick`, or skipped) stays on `lastTick`.
 */
export type PlaybackClock =
  | {
      readonly kind: 'RUNNING';
      readonly speed: Speed;
      readonly lastTick: Tick;
      readonly originTick: Tick;
      readonly originMs: number;
    }
  | { readonly kind: 'ENDED'; readonly speed: Speed; readonly lastTick: Tick };

export function startClock(lastTick: Tick, nowMs: number): PlaybackClock {
  return { kind: 'RUNNING', speed: 1, lastTick, originTick: asTick(0), originMs: nowMs };
}

function ticksSinceOrigin(
  clock: Extract<PlaybackClock, { kind: 'RUNNING' }>,
  nowMs: number,
): number {
  return Math.floor(((nowMs - clock.originMs) * clock.speed) / MS_PER_TICK_AT_1X);
}

/** The tick shown at `nowMs`: the running count capped at `lastTick`. */
export function tickAt(clock: PlaybackClock, nowMs: number): Tick {
  if (clock.kind === 'ENDED') return clock.lastTick;
  return asTick(Math.min(clock.lastTick, clock.originTick + ticksSinceOrigin(clock, nowMs)));
}

/** True once the clock has run past `lastTick` (its last tick shown for a whole tick) or was skipped. */
export function hasEnded(clock: PlaybackClock, nowMs: number): boolean {
  return (
    clock.kind === 'ENDED' || clock.originTick + ticksSinceOrigin(clock, nowMs) > clock.lastTick
  );
}

export function withSpeed(clock: PlaybackClock, speed: Speed, nowMs: number): PlaybackClock {
  if (clock.kind === 'ENDED' || hasEnded(clock, nowMs)) {
    return { kind: 'ENDED', speed, lastTick: clock.lastTick };
  }
  return { ...clock, speed, originTick: tickAt(clock, nowMs), originMs: nowMs };
}

export function skip(clock: PlaybackClock): PlaybackClock {
  return { kind: 'ENDED', speed: clock.speed, lastTick: clock.lastTick };
}
