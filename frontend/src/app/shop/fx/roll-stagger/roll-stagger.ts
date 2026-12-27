export const ROLL_STAGGER_MS = 40;

export const OVERSHOOT_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const ROLL_OUT = {
  durationMs: 120,
  easing: 'ease-in',
  keyframes: [
    { transform: 'translateY(0px)', opacity: 1 },
    { transform: 'translateY(24px)', opacity: 0 },
  ],
} as const;

export const ROLL_IN = {
  durationMs: 180,
  easing: OVERSHOOT_EASING,
  keyframes: [
    { transform: 'translateY(16px) scale(0.9)', opacity: 0 },
    { transform: 'translateY(0px) scale(1)', opacity: 1 },
  ],
} as const;

export function rollDelays(cards: number): number[] {
  return Array.from({ length: cards }, (_, card) => card * ROLL_STAGGER_MS);
}
