import { ROLL_IN, ROLL_OUT, rollDelays } from './roll-stagger';

describe('roll stagger', () => {
  it('delays the 5 cards 0, 40, 80, 120, 160ms from left to right', () => {
    expect(rollDelays(5)).toEqual([0, 40, 80, 120, 160]);
  });

  it('drops an old card 24px while fading it out over 120ms', () => {
    expect(ROLL_OUT.durationMs).toBe(120);
    expect(ROLL_OUT.keyframes).toEqual([
      { transform: 'translateY(0px)', opacity: 1 },
      { transform: 'translateY(24px)', opacity: 0 },
    ]);
  });

  it('pops a new card in from 16px below, scale 0.9 → 1 with overshoot, over 180ms', () => {
    expect(ROLL_IN.durationMs).toBe(180);
    expect(ROLL_IN.keyframes).toEqual([
      { transform: 'translateY(16px) scale(0.9)', opacity: 0 },
      { transform: 'translateY(0px) scale(1)', opacity: 1 },
    ]);
    const [, y1, , y2] = /cubic-bezier\(([^)]+)\)/
      .exec(ROLL_IN.easing)?.[1]
      .split(',')
      .map(Number) ?? [0, 0, 0, 0];
    expect(Math.max(y1, y2)).toBeGreaterThan(1);
  });
});
