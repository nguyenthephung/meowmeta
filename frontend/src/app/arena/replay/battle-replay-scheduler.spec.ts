import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { asTick, type Tick } from '../../api/contract';
import {
  ANIMATION_FRAMES,
  BattleReplayScheduler,
  type AnimationFrames,
  type PainterFrame,
} from './battle-replay-scheduler';

class FakeFrames implements AnimationFrames {
  private next = 1;
  readonly pending = new Map<number, (timestampMs: number) => void>();
  request(callback: (timestampMs: number) => void): number {
    const handle = this.next++;
    this.pending.set(handle, callback);
    return handle;
  }
  cancel(handle: number): void {
    this.pending.delete(handle);
  }
  fire(timestampMs: number): void {
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const callback of callbacks) callback(timestampMs);
  }
}

const timeline = (lastTick: number, hitstopMs: [number, number][] = []) => ({
  lastTick: asTick(lastTick),
  hitstopMs: new Map<Tick, number>(hitstopMs.map(([tick, ms]) => [asTick(tick), ms])),
});
function setup() {
  const frames = new FakeFrames();
  TestBed.configureTestingModule({ providers: [{ provide: ANIMATION_FRAMES, useValue: frames }] });
  const injector = createEnvironmentInjector(
    [BattleReplayScheduler],
    TestBed.inject(EnvironmentInjector),
  );
  return { frames, injector, scheduler: injector.get(BattleReplayScheduler) };
}

describe('BattleReplayScheduler', () => {
  it('counts ticks from the first animation frame at the chosen speed', () => {
    const { frames, scheduler } = setup();
    scheduler.start(timeline(90));
    frames.fire(5000);
    expect(scheduler.tick()).toBe(0);
    frames.fire(5250);
    expect(scheduler.tick()).toBe(2);
    scheduler.setSpeed(4);
    frames.fire(5300);
    expect([scheduler.speed(), scheduler.tick(), scheduler.elapsedMs()]).toEqual([4, 4, 300]);
  });

  it('reports how far the shown tick has played, and 0 once ended', () => {
    const { frames, scheduler } = setup();
    scheduler.start(timeline(90));
    frames.fire(1000);
    frames.fire(1240);
    expect([scheduler.tick(), scheduler.tickProgress()]).toEqual([2, 0.4]);
    scheduler.skip();
    expect(scheduler.tickProgress()).toBe(0);
  });
  it('reports the hitstop phase while a crit tick is held', () => {
    const { frames, scheduler } = setup();
    scheduler.start(timeline(90, [[2, 60]]));
    frames.fire(0);
    frames.fire(230);
    expect([scheduler.tick(), scheduler.phase()]).toEqual([2, 'HITSTOP']);
    frames.fire(260);
    expect([scheduler.tick(), scheduler.phase()]).toEqual([2, 'PLAYING']);
    scheduler.skip();
    expect([scheduler.tick(), scheduler.phase()]).toEqual([90, 'ENDED']);
  });
  it('stops requesting frames once the replay has ended', () => {
    const { frames, scheduler } = setup();
    scheduler.start(timeline(3));
    frames.fire(0);
    frames.fire(400);
    expect([scheduler.tick(), scheduler.ended()]).toEqual([3, true]);
    expect(frames.pending.size).toBe(0);
  });

  it('skips to the last tick and paints one last frame before it stops', () => {
    const { frames, scheduler } = setup();
    const painted: PainterFrame[] = [];
    scheduler.registerPainter((frame) => painted.push(frame));
    scheduler.start(timeline(90));
    frames.fire(0);
    scheduler.skip();
    expect([scheduler.tick(), scheduler.ended()]).toEqual([90, true]);
    expect(frames.pending.size).toBe(1);
    frames.fire(40);
    expect(painted.at(-1)).toEqual({ tick: 90, msIntoTick: 0, speed: 1, skippedTo: 90 });
    expect(frames.pending.size).toBe(0);
  });
  it('calls every painter inside its animation frame, after the clock moved', () => {
    const { frames, scheduler } = setup();
    const painted: [string, PainterFrame][] = [];
    scheduler.registerPainter((frame) => painted.push(['a', frame]));
    const unregister = scheduler.registerPainter((frame) => painted.push(['b', frame]));
    scheduler.start(timeline(90, [[3, 60]]));
    expect(painted).toEqual([]);
    frames.fire(1000);
    scheduler.setSpeed(2);
    frames.fire(1070);
    expect(painted.slice(-2)).toEqual([
      ['a', { tick: 1, msIntoTick: 20, speed: 2 }],
      ['b', { tick: 1, msIntoTick: 20, speed: 2 }],
    ]);
    unregister();
    frames.fire(1160);
    expect([scheduler.phase(), painted.at(-1)]).toEqual([
      'HITSTOP',
      ['a', { tick: 3, msIntoTick: 0, speed: 2 }],
    ]);
    expect(painted.filter(([name]) => name === 'b')).toHaveLength(2);
  });

  it('keeps requesting frames through HOLDING_END and stops once ENDED', () => {
    const { frames, scheduler } = setup();
    scheduler.start({ ...timeline(3), postEndHoldMs: 700 });
    frames.fire(0);
    frames.fire(400);
    expect([scheduler.tick(), scheduler.phase(), scheduler.ended()]).toEqual([
      3,
      'HOLDING_END',
      false,
    ]);
    expect(frames.pending.size).toBe(1);
    frames.fire(1100);
    expect([scheduler.tick(), scheduler.phase(), scheduler.ended()]).toEqual([3, 'ENDED', true]);
    expect(frames.pending.size).toBe(0);
  });

  it('cancels its frame when its injector is destroyed', () => {
    const { frames, injector, scheduler } = setup();
    scheduler.start(timeline(90));
    expect(frames.pending.size).toBe(1);
    injector.destroy();
    expect(frames.pending.size).toBe(0);
  });
});
