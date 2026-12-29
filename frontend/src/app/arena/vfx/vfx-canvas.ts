import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { BattleReplayScheduler, type PainterFrame } from '../replay/battle-replay-scheduler';
import type { VfxEvent } from './vfx-events';
import {
  beamsAt,
  marksAt,
  outlineRect,
  particleRects,
  particlesAt,
  strokeRects,
  type PixelRect,
} from './vfx-frame';
const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;
@Component({
  selector: 'mm-vfx-canvas',
  template: `<canvas
    #canvas
    class="pixelated pointer-events-none absolute inset-0"
    [width]="width"
    [height]="height"
    aria-hidden="true"
    data-testid="vfx-canvas"
  ></canvas>`,
  host: { class: 'pointer-events-none absolute inset-0 block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VfxCanvas {
  readonly events = input.required<readonly VfxEvent[]>();
  readonly reducedMotion = input.required<boolean>();
  protected readonly width = STAGE_WIDTH;
  protected readonly height = STAGE_HEIGHT;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly scheduler = inject(BattleReplayScheduler);
  private context: CanvasRenderingContext2D | undefined;
  constructor() {
    const unregister = this.scheduler.registerPainter((frame) => this.paint(frame));
    inject(DestroyRef).onDestroy(unregister);
  }
  private context2d(): CanvasRenderingContext2D {
    if (this.context !== undefined) return this.context;
    const context = this.canvas().nativeElement.getContext('2d');
    if (context === null) throw new Error('the VFX canvas has no 2D context');
    context.imageSmoothingEnabled = false;
    this.context = context;
    return context;
  }
  private paint(frame: PainterFrame): void {
    const context = this.context2d();
    context.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    if (frame.skippedTo !== undefined || this.scheduler.ended() || this.reducedMotion()) return;
    const ms = frame.msIntoTick * frame.speed;
    const fill = (rects: readonly PixelRect[]) => {
      for (const { x, y, width, height } of rects) context.fillRect(x, y, width, height);
    };
    for (const stroke of beamsAt(this.events(), frame.tick, ms)) {
      context.fillStyle = stroke.color;
      fill(strokeRects(stroke));
    }
    for (const particle of particlesAt(this.events(), frame.tick, ms)) {
      context.fillStyle = particle.color;
      fill(particleRects(particle));
    }
    for (const mark of marksAt(this.events(), frame.tick)) {
      context.fillStyle = mark.outline;
      fill(mark.rects.map(outlineRect));
      context.fillStyle = mark.color;
      fill(mark.rects);
    }
  }
}
