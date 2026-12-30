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
import { SHARD_PX, type Particle } from './particle';
import { SpriteCopies, type SpriteRef } from './sprite-copy';
import { particleRects, strokeRects, type PixelRect, type VfxFrame } from './vfx-frame';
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
  readonly frame = input.required<VfxFrame>();
  readonly sprites = input.required<readonly SpriteRef[]>();
  readonly reducedMotion = input.required<boolean>();
  protected readonly width = STAGE_WIDTH;
  protected readonly height = STAGE_HEIGHT;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly scheduler = inject(BattleReplayScheduler);
  private readonly copies = new SpriteCopies(SHARD_PX);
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
    for (const sprite of this.sprites()) this.copies.ready(sprite);
    const { beams, marks, particles } = this.frame();
    const fill = (rects: readonly PixelRect[]) => {
      for (const { x, y, width, height } of rects) context.fillRect(x, y, width, height);
    };
    for (const stroke of beams) {
      context.fillStyle = stroke.color;
      fill(strokeRects(stroke));
    }
    for (const { layers } of marks) {
      for (const { color, rects } of layers) {
        context.fillStyle = color;
        fill(rects);
      }
    }
    for (const particle of particles) this.drawParticle(context, particle, fill);
  }
  private drawParticle(
    context: CanvasRenderingContext2D,
    particle: Particle,
    fill: (rects: readonly PixelRect[]) => void,
  ): void {
    switch (particle.shape) {
      case 'SILHOUETTE': {
        const copy = this.copies.ready(particle.sprite);
        if (copy !== undefined) {
          context.drawImage(copy.silhouette(particle.color), particle.x, particle.y);
        }
        return;
      }
      case 'SHARD': {
        const copy = this.copies.ready(particle.sprite);
        const block = copy?.blocks[particle.cut % copy.blocks.length];
        if (copy === undefined || block === undefined) return;
        const { x, y } = particle;
        context.drawImage(
          copy.solid,
          block.x,
          block.y,
          SHARD_PX,
          SHARD_PX,
          x,
          y,
          SHARD_PX,
          SHARD_PX,
        );
        return;
      }
      default:
        context.fillStyle = particle.color;
        fill(particleRects(particle));
    }
  }
}
