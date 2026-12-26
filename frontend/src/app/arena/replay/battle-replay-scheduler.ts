import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { asTick, type Tick } from '../../api/contract';
import {
  hasEnded,
  skip,
  startClock,
  tickAt,
  withSpeed,
  type PlaybackClock,
  type Speed,
} from './playback-clock';

export interface AnimationFrames {
  request(callback: (timestampMs: number) => void): number;
  cancel(handle: number): void;
}

export const ANIMATION_FRAMES = new InjectionToken<AnimationFrames>('ANIMATION_FRAMES', {
  providedIn: 'root',
  factory: () => ({
    request: (callback) => requestAnimationFrame(callback),
    cancel: (handle) => cancelAnimationFrame(handle),
  }),
});

/**
 * The only replay timer (N3). Provide it per Battle screen: it runs one animation-frame loop from `start` until the
 * clock ends, is skipped, or the providing injector is destroyed, and exposes the shown tick as a signal.
 */
@Injectable()
export class BattleReplayScheduler {
  private readonly frames = inject(ANIMATION_FRAMES);
  private readonly nowMs = signal(0);
  private readonly clock = signal<PlaybackClock | undefined>(undefined);
  private originTimestampMs: number | undefined;
  private handle: number | undefined;
  readonly elapsedMs = this.nowMs.asReadonly();
  readonly speed = computed((): Speed => this.clock()?.speed ?? 1);
  readonly tick = computed((): Tick => {
    const clock = this.clock();
    return clock === undefined ? asTick(0) : tickAt(clock, this.nowMs());
  });
  readonly ended = computed(() => {
    const clock = this.clock();
    return clock !== undefined && hasEnded(clock, this.nowMs());
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start(lastTick: Tick): void {
    this.stop();
    this.originTimestampMs = undefined;
    this.nowMs.set(0);
    this.clock.set(startClock(lastTick, 0));
    this.handle = this.frames.request(this.onFrame);
  }

  setSpeed(speed: Speed): void {
    const clock = this.clock();
    if (clock !== undefined) this.clock.set(withSpeed(clock, speed, this.nowMs()));
  }

  skip(): void {
    const clock = this.clock();
    if (clock !== undefined) this.clock.set(skip(clock));
    this.stop();
  }

  stop(): void {
    if (this.handle !== undefined) this.frames.cancel(this.handle);
    this.handle = undefined;
  }

  private readonly onFrame = (timestampMs: number): void => {
    this.originTimestampMs ??= timestampMs;
    this.nowMs.set(timestampMs - this.originTimestampMs);
    this.handle = this.ended() ? undefined : this.frames.request(this.onFrame);
  };
}
