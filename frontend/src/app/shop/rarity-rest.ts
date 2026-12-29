import type { Rarity } from '../api/contract';
import type { Frame } from './piece-style';
export const SHINE_STEPS = 6;
export const SHINE_MS = 360;
export const DOT_STEPS = 16;
export const REST_STAGGER_MS = 400;
const SHINE_REACH_PX = 6;
const DOT_PX = 4;
const DOT_INSET_PX = 2;
const DOT_STEPS_PER_EDGE = DOT_STEPS / 4;
type ShineKeyframes = 'rest-shine-slow' | 'rest-shine-fast';
interface RestCycle {
  readonly shineEveryMs: number;
  readonly keyframes: ShineKeyframes;
  readonly dots: 0 | 2 | 4;
  readonly dotLoopMs?: number;
  readonly secondStripe?: string;
}
const SLOW = { shineEveryMs: 4800, keyframes: 'rest-shine-slow' } as const;
const FAST = { shineEveryMs: 2400, keyframes: 'rest-shine-fast' } as const;
/** Idle effect of each Rarity on a sprite leaf; COMMON has none (GDD 7.1.1 "Bậc Rarity lúc nghỉ"). */
export const REST_CYCLE: Readonly<Record<Rarity, RestCycle | undefined>> = {
  COMMON: undefined,
  RARE: { ...SLOW, dots: 0 },
  EPIC: { ...SLOW, dots: 2, dotLoopMs: 2400 },
  LEGENDARY: { ...SLOW, dots: 4, dotLoopMs: 2400, secondStripe: '#fee761' },
  GODLY: { ...FAST, dots: 4, dotLoopMs: 1200, secondStripe: '#fee761' },
  UNIQUE: { ...FAST, dots: 4, dotLoopMs: 1200, secondStripe: '#2ce8f5' },
};
export interface RestLook extends RestCycle {
  readonly rarity: Rarity;
  readonly index: number;
  readonly dotColor?: string;
  readonly tilePx: number;
  readonly tileTopPx: number;
  readonly shineFromPx: number;
  readonly shineStepPx: number;
  readonly dotStepXPx: number;
  readonly dotStepYPx: number;
}
/** Idle shine and dots of the `index`-th item, sized for a sprite leaf of `frame` pixels; undefined for COMMON. */
export function restLook(
  rarity: Rarity,
  fxColor: string | undefined,
  index: number,
  { width, height }: Frame,
): RestLook | undefined {
  const cycle = REST_CYCLE[rarity];
  if (cycle === undefined) return undefined;
  const tilePx = width + height;
  const travelPx = width + height + 2 * SHINE_REACH_PX;
  const shineStepPx = Math.ceil(travelPx / SHINE_STEPS);
  const hiddenLeftPx = -(width / 2 + height + SHINE_REACH_PX);
  return {
    ...cycle,
    rarity,
    index,
    ...(cycle.dots === 0 || fxColor === undefined ? {} : { dotColor: fxColor }),
    tilePx,
    tileTopPx: (height - tilePx) / 2,
    shineFromPx: Math.floor(hiddenLeftPx + shineStepPx / 2),
    shineStepPx,
    dotStepXPx: (width - 2 * DOT_INSET_PX - DOT_PX) / DOT_STEPS_PER_EDGE,
    dotStepYPx: (height - 2 * DOT_INSET_PX - DOT_PX) / DOT_STEPS_PER_EDGE,
  };
}
export interface RestStep {
  readonly shine: number;
  readonly dot: number;
}
export const REST_STILL: RestStep = { shine: SHINE_STEPS, dot: 0 };
/** Shine step (0..5, or 6 while no stripe shows) and dot step (0..15) at `clockMs` of a clock that all items share. */
export function restStepAt(
  { index, shineEveryMs, dotLoopMs }: RestLook,
  clockMs: number,
): RestStep {
  const at = clockMs + index * REST_STAGGER_MS;
  const intoShine = at % shineEveryMs;
  return {
    shine: intoShine < SHINE_MS ? Math.floor((intoShine * SHINE_STEPS) / SHINE_MS) : SHINE_STEPS,
    dot: dotLoopMs === undefined ? 0 : Math.floor(((at % dotLoopMs) * DOT_STEPS) / dotLoopMs),
  };
}
