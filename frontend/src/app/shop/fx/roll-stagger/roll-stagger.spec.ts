import { ROLL_IN, TARP_COVER_MS, TARP_YANK_MS, rollDelays } from './roll-stagger';
describe('roll stagger', () => {
  it('covers the stall with the tarp in 140ms and yanks it away in 160ms', () => {
    expect([TARP_COVER_MS, TARP_YANK_MS]).toEqual([140, 160]);
  });
  it('pops the 5 new items in 40ms apart from left to right once the tarp covers the stall', () => {
    expect(rollDelays(5)).toEqual([140, 180, 220, 260, 300]);
  });
  it('pops a new item in from 16px below, scale 0.9 → 1 with overshoot, over 180ms', () => {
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
