export const ROPE_STRETCH_MAX_PX = 48;
export const ROPE_FIRE_PX = 40;
export interface RopePull {
  readonly stretchPx: number;
  readonly fires: boolean;
}
export function ropePull(dyPx: number): RopePull {
  const dy = Math.max(0, Math.round(dyPx));
  return { stretchPx: Math.min(dy, ROPE_STRETCH_MAX_PX), fires: dy >= ROPE_FIRE_PX };
}
export const ROPE_JERK = {
  durationMs: 180,
  easing: 'steps(6, end)',
  keyframes: [
    { transform: 'translate(0px, 0px)' },
    { transform: 'translate(3px, 2px)' },
    { transform: 'translate(-3px, 0px)' },
    { transform: 'translate(2px, 1px)' },
    { transform: 'translate(0px, 0px)' },
  ],
} as const;
export const ROPE_HOLD_MS = 400;
export const ROPE_HINT_MS = 2000;
export const ROPE_NUDGE = {
  durationMs: 120,
  easing: 'steps(3, end)',
  keyframes: [
    { transform: 'translate(0px, 0px)' },
    { transform: 'translate(0px, 4px)' },
    { transform: 'translate(0px, 0px)' },
  ],
} as const;
