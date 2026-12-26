import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { asTick } from '../../api/contract';
import {
  ANIMATION_FRAMES,
  BattleReplayScheduler,
  type AnimationFrames,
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
    scheduler.start(asTick(90));
    frames.fire(5000);
    expect(scheduler.tick()).toBe(0);
    frames.fire(5250);
    expect(scheduler.tick()).toBe(2);
    scheduler.setSpeed(4);
    frames.fire(5300);
    expect([scheduler.speed(), scheduler.tick(), scheduler.elapsedMs()]).toEqual([4, 4, 300]);
  });

  it('stops requesting frames once the replay has ended', () => {
    const { frames, scheduler } = setup();
    scheduler.start(asTick(3));
    frames.fire(0);
    frames.fire(400);
    expect([scheduler.tick(), scheduler.ended()]).toEqual([3, true]);
    expect(frames.pending.size).toBe(0);
  });

  it('skips to the last tick and cancels the pending frame', () => {
    const { frames, scheduler } = setup();
    scheduler.start(asTick(90));
    frames.fire(0);
    scheduler.skip();
    expect([scheduler.tick(), scheduler.ended()]).toEqual([90, true]);
    expect(frames.pending.size).toBe(0);
  });

  it('cancels its frame when its injector is destroyed', () => {
    const { frames, injector, scheduler } = setup();
    scheduler.start(asTick(90));
    expect(frames.pending.size).toBe(1);
    injector.destroy();
    expect(frames.pending.size).toBe(0);
  });
});
