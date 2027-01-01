import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ClassCode, Side } from '../../api/contract';
import type { Squash } from '../replay/fx-curves';
const FACING: Readonly<Record<Side, number>> = { LEFT: 1, RIGHT: -1 };

export type HeroSpriteSrc = `assets/sprites/heroes/${ClassCode}.webp`;

@Component({
  selector: 'mm-hero-sprite',
  template: `<div
      class="ground-shadow pointer-events-none absolute -bottom-2 left-[18px] h-5 w-[124px]"
      aria-hidden="true"
    ></div>
    <img
      class="pixelated relative block origin-bottom"
      [class.animate-hero-breathe]="breathing()"
      [src]="src()"
      [alt]="name()"
      width="160"
      height="240"
    />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-60 w-40 shrink-0 origin-bottom',
    '[style.scale]': 'scale()',
    '[attr.data-side]': 'side()',
  },
})
export class HeroSprite {
  readonly classCode = input.required<ClassCode>();
  readonly side = input.required<Side>();
  readonly name = input.required<string>();
  readonly breathing = input(true);
  readonly squash = input<Squash>([1, 1]);
  protected readonly scale = computed(() => {
    const [x, y] = this.squash();
    const facing = FACING[this.side()];
    return facing === 1 && x === 1 && y === 1 ? null : `${facing * x} ${y}`;
  });
  protected readonly src = computed(
    (): HeroSpriteSrc => `assets/sprites/heroes/${this.classCode()}.webp`,
  );
}
