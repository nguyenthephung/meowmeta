import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { asTick } from '../../api/contract';
import {
  readClock,
  skip,
  startClock,
  withSpeed,
  type ClockReading,
  type PlaybackClock,
  type PlaybackTimeline,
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
 * clock ends, is skipped, or the providing injector is destroyed, and exposes the clock reading (shown tick and
 * phase) and the real time since the first frame as signals.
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
  readonly reading = computed((): ClockReading => {
    const clock = this.clock();
    return clock === undefined
      ? { phase: 'PLAYING', tick: asTick(0) }
      : readClock(clock, this.nowMs());
  });
  readonly tick = computed(() => this.reading().tick);
  readonly phase = computed(() => this.reading().phase);
  readonly ended = computed(() => this.phase() === 'ENDED');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start(timeline: PlaybackTimeline): void {
    this.stop();
    this.originTimestampMs = undefined;
    this.nowMs.set(0);
    this.clock.set(startClock(timeline, 0));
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
