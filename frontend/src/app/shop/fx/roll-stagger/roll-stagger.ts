export const ROLL_STAGGER_MS = 40;
export const TARP_COVER_MS = 140;
export const TARP_YANK_MS = 160;
export const OVERSHOOT_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
export const ROLL_IN = {
  durationMs: 180,
  easing: OVERSHOOT_EASING,
  keyframes: [
    { transform: 'translateY(16px) scale(0.9)', opacity: 0 },
    { transform: 'translateY(0px) scale(1)', opacity: 1 },
  ],
} as const;
export function rollDelays(items: number): number[] {
  return Array.from({ length: items }, (_, item) => TARP_COVER_MS + item * ROLL_STAGGER_MS);
}
