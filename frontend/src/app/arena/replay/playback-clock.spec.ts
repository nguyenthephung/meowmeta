import { asTick } from '../../api/contract';
import { hasEnded, skip, startClock, tickAt, withSpeed } from './playback-clock';

const LAST_TICK = asTick(90);

describe('playback clock', () => {
  it('advances one tick every 100ms at 1x, 50ms at 2x and 25ms at 4x', () => {
    const clock = startClock(LAST_TICK, 1000);
    expect([1000, 1099, 1100, 1350].map((ms) => tickAt(clock, ms))).toEqual([0, 0, 1, 3]);
    const at2x = withSpeed(startClock(LAST_TICK, 0), 2, 0);
    expect([49, 50, 175].map((ms) => tickAt(at2x, ms))).toEqual([0, 1, 3]);
    const at4x = withSpeed(startClock(LAST_TICK, 0), 4, 0);
    expect([24, 25, 100].map((ms) => tickAt(at4x, ms))).toEqual([0, 1, 4]);
  });

  it('keeps the shown tick when the speed changes', () => {
    const at1x = startClock(LAST_TICK, 0);
    expect(tickAt(at1x, 350)).toBe(3);
    const at4x = withSpeed(at1x, 4, 350);
    expect(at4x.speed).toBe(4);
    expect(tickAt(at4x, 350)).toBe(3);
    expect(tickAt(at4x, 375)).toBe(4);
    const at2x = withSpeed(at4x, 2, 400);
    expect(tickAt(at2x, 400)).toBe(5);
    expect(tickAt(at2x, 450)).toBe(6);
  });

  it('stops on the last tick and ends once it has run past it', () => {
    const clock = startClock(LAST_TICK, 0);
    expect(tickAt(clock, 9000)).toBe(90);
    expect(hasEnded(clock, 9099)).toBe(false);
    expect(tickAt(clock, 9100)).toBe(90);
    expect(hasEnded(clock, 9100)).toBe(true);
  });

  it('stays ended when the speed changes after the end', () => {
    const ended = withSpeed(startClock(LAST_TICK, 0), 2, 9500);
    expect(hasEnded(ended, 9500)).toBe(true);
    expect(tickAt(ended, 9500)).toBe(90);
  });

  it('skips straight to the last tick at any speed', () => {
    const skipped = skip(withSpeed(startClock(LAST_TICK, 0), 4, 100));
    expect(tickAt(skipped, 100)).toBe(90);
    expect(hasEnded(skipped, 100)).toBe(true);
    expect(skipped.speed).toBe(4);
  });
});
