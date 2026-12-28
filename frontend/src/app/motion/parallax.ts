import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { REDUCED_MOTION } from './reduced-motion';
export interface ParallaxFrame {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export interface ParallaxOffset {
  readonly x: number;
  readonly y: number;
}
export const PARALLAX_LAYERS = { far: 0.5, mid: 1 } as const;
const REACH_X_PX = 16;
const REACH_Y_PX = 8;
const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));
const unit = (at: number, start: number, length: number) =>
  clampUnit(((at - start) / length) * 2 - 1);
/** GDD 7.1.1 "Parallax Shop": `(−round(f × nx × 16), −round(f × ny × 8))`, nx and ny clamped to [-1, 1]. */
export function parallaxOffset(
  pointer: { readonly x: number; readonly y: number },
  frame: ParallaxFrame,
  factor: number,
): ParallaxOffset {
  const nx = unit(pointer.x, frame.left, frame.width);
  const ny = unit(pointer.y, frame.top, frame.height);
  return {
    x: -Math.round(factor * nx * REACH_X_PX) + 0,
    y: -Math.round(factor * ny * REACH_Y_PX) + 0,
  };
}
export function parallaxStyle({ x, y }: ParallaxOffset): string {
  return `${x}px, ${y}px`;
}
/** Writes `--parallax-far` / `--parallax-mid` on the host from one passive document `pointermove` listener. */
@Directive({ selector: '[mmParallax]' })
export class Parallax {
  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    if (inject(REDUCED_MOTION)()) return;
    const document = host.ownerDocument;
    const follow = (event: PointerEvent) => {
      const frame = host.getBoundingClientRect();
      const pointer = { x: event.clientX, y: event.clientY };
      for (const [layer, factor] of Object.entries(PARALLAX_LAYERS)) {
        host.style.setProperty(
          `--parallax-${layer}`,
          parallaxStyle(parallaxOffset(pointer, frame, factor)),
        );
      }
    };
    document.addEventListener('pointermove', follow, { passive: true });
    inject(DestroyRef).onDestroy(() => document.removeEventListener('pointermove', follow));
  }
}
