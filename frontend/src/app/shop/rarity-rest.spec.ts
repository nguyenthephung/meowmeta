import { RARITIES } from '../api/contract';
import { REST_CYCLE, REST_STILL, restLook, restStepAt } from './rarity-rest';

const CELL = { width: 64, height: 64 };

describe('idle Rarity effect (GDD 7.1.1 "Bậc Rarity lúc nghỉ")', () => {
  it('gives COMMON nothing, RARE a shine every 4800ms, EPIC 2 dots, LEGENDARY 4 dots and a butter stripe, GODLY twice the pace, UNIQUE a cyan stripe', () => {
    expect(REST_CYCLE.COMMON).toBeUndefined();
    expect(restLook('COMMON', '#ffffff', 0, CELL)).toBeUndefined();
    expect(RARITIES.slice(1).map((rarity) => REST_CYCLE[rarity]?.shineEveryMs)).toEqual([
      4800, 4800, 4800, 2400, 2400,
    ]);
    expect(RARITIES.slice(1).map((rarity) => REST_CYCLE[rarity]?.dots)).toEqual([0, 2, 4, 4, 4]);
    expect(RARITIES.slice(1).map((rarity) => REST_CYCLE[rarity]?.dotLoopMs)).toEqual([
      undefined,
      2400,
      2400,
      1200,
      1200,
    ]);
    expect(RARITIES.slice(1).map((rarity) => REST_CYCLE[rarity]?.secondStripe)).toEqual([
      undefined,
      undefined,
      '#fee761',
      '#fee761',
      '#2ce8f5',
    ]);
  });

  it('colours the dots with the fx colour of the item, and draws none for RARE', () => {
    expect(restLook('RARE', '#b55088', 0, CELL)).not.toHaveProperty('dotColor');
    expect(restLook('EPIC', '#b55088', 0, CELL)?.dotColor).toBe('#b55088');
  });

  it.each([
    { width: 32, height: 32 },
    { width: 64, height: 64 },
    { width: 64, height: 128 },
    { width: 128, height: 64 },
    { width: 192, height: 128 },
  ])('moves the stripe and the dots of a $width×$height leaf on whole pixels', (frame) => {
    const look = restLook('LEGENDARY', '#ffffff', 2, frame);
    if (look === undefined) throw new Error('no look');
    const { tilePx, tileTopPx, shineFromPx, shineStepPx, dotStepXPx, dotStepYPx } = look;
    for (const px of [tilePx, tileTopPx, shineFromPx, shineStepPx, dotStepXPx, dotStepYPx]) {
      expect(Number.isInteger(px)).toBe(true);
    }
    const stripeLeft = (step: number) =>
      shineFromPx + step * shineStepPx + tilePx / 2 - frame.height / 2 - 6;
    const stripeRight = (step: number) =>
      shineFromPx + step * shineStepPx + tilePx / 2 + frame.height / 2 + 6;
    expect(stripeLeft(6)).toBeGreaterThanOrEqual(frame.width);
    expect(stripeRight(0)).toBeGreaterThan(0);
    expect(stripeLeft(5)).toBeLessThan(frame.width);
    expect(2 + 4 * dotStepXPx + 4).toBe(frame.width - 2);
    expect(2 + 4 * dotStepYPx + 4).toBe(frame.height - 2);
  });

  it('sweeps the stripe over 6 steps in the first 360ms of each cycle and rests for the remainder', () => {
    const look = restLook('RARE', undefined, 0, CELL);
    if (look === undefined) throw new Error('no look');
    expect([0, 59, 60, 300, 359].map((ms) => restStepAt(look, ms).shine)).toEqual([0, 0, 1, 5, 5]);
    expect([360, 2000, 4799].map((ms) => restStepAt(look, ms).shine)).toEqual([6, 6, 6]);
    expect(restStepAt(look, 4800)).toEqual({ shine: 0, dot: 0 });
    expect(REST_STILL).toEqual({ shine: 6, dot: 0 });
  });

  it('walks the dots through 16 steps per loop and staggers each item by 400ms', () => {
    const first = restLook('GODLY', '#ffffff', 0, CELL);
    const third = restLook('GODLY', '#ffffff', 2, CELL);
    if (first === undefined || third === undefined) throw new Error('no look');
    expect([0, 74, 75, 1199, 1200].map((ms) => restStepAt(first, ms).dot)).toEqual([
      0, 0, 1, 15, 0,
    ]);
    expect(restStepAt(third, 0)).toEqual(restStepAt(first, 800));
    expect(restStepAt(third, 1600).shine).toBe(0);
  });
});
