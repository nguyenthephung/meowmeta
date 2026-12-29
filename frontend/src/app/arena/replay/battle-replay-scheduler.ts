import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { asTick, type Tick } from '../../api/contract';
import {
  MS_PER_TICK_AT_1X,
  readClock,
  skip,
  startClock,
  tickProgress,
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

export interface PainterFrame {
  readonly tick: Tick;
  readonly msIntoTick: number;
  readonly speed: Speed;
  readonly skippedTo?: Tick;
}
export type Painter = (frame: PainterFrame) => void;
@Injectable()
export class BattleReplayScheduler {
  private readonly frames = inject(ANIMATION_FRAMES);
  private readonly nowMs = signal(0);
  private readonly clock = signal<PlaybackClock | undefined>(undefined);
  private originTimestampMs: number | undefined;
  private handle: number | undefined;
  private readonly painters = new Set<Painter>();
  private skippedTo: Tick | undefined;
  readonly elapsedMs = this.nowMs.asReadonly();
  readonly speed = computed((): Speed => this.clock()?.speed ?? 1);
  readonly reading = computed((): ClockReading => {
    const clock = this.clock();
    return clock === undefined
      ? { phase: 'PLAYING', tick: asTick(0) }
      : readClock(clock, this.nowMs());
  });
  readonly tick = computed(() => this.reading().tick);
  readonly tickProgress = computed((): number => {
    const clock = this.clock();
    return clock === undefined ? 0 : tickProgress(clock, this.nowMs());
  });
  readonly phase = computed(() => this.reading().phase);
  readonly ended = computed(() => this.phase() === 'ENDED');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  registerPainter(painter: Painter): () => void {
    this.painters.add(painter);
    return () => this.painters.delete(painter);
  }
  start(timeline: PlaybackTimeline): void {
    this.stop();
    this.skippedTo = undefined;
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
    if (clock === undefined) return;
    this.clock.set(skip(clock));
    this.skippedTo = clock.timeline.lastTick;
    this.handle ??= this.frames.request(this.onFrame);
  }

  stop(): void {
    if (this.handle !== undefined) this.frames.cancel(this.handle);
    this.handle = undefined;
  }

  private readonly onFrame = (timestampMs: number): void => {
    this.originTimestampMs ??= timestampMs;
    this.nowMs.set(timestampMs - this.originTimestampMs);
    this.paint();
    this.handle = this.ended() ? undefined : this.frames.request(this.onFrame);
  };
  private paint(): void {
    const skippedTo = this.skippedTo;
    this.skippedTo = undefined;
    const speed = this.speed();
    const frame: PainterFrame = {
      tick: this.tick(),
      msIntoTick: (this.tickProgress() * MS_PER_TICK_AT_1X) / speed,
      speed,
      ...(skippedTo === undefined ? {} : { skippedTo }),
    };
    for (const painter of this.painters) painter(frame);
  }
}
