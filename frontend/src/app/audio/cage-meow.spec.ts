import { MEOW_GAP_SECONDS, isMeowDue } from './cage-meow';

describe('isMeowDue', () => {
  it('meows on the first hover of a compartment', () => {
    expect(isMeowDue(undefined, 12)).toBe(true);
  });
  it('stays quiet until 600ms of AudioContext time have passed', () => {
    expect(MEOW_GAP_SECONDS).toBe(0.6);
    expect(isMeowDue(0, 0.2)).toBe(false);
    expect(isMeowDue(0, 0.59)).toBe(false);
    expect(isMeowDue(0, 0.6)).toBe(true);
  });
  it('lets 5 hovers spread over 1s meow at most twice', () => {
    let lastAt: number | undefined;
    const meows = [0, 0.25, 0.5, 0.75, 1].filter((now) => {
      if (!isMeowDue(lastAt, now)) return false;
      lastAt = now;
      return true;
    });
    expect(meows).toEqual([0, 0.75]);
  });
});
