import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ClassCode, Side } from '../../api/contract';

export type HeroSpriteSrc = `assets/sprites/heroes/${ClassCode}.png`;

@Component({
  selector: 'mm-hero-sprite',
  template: `<img
    class="pixelated block origin-bottom"
    [class.animate-hero-breathe]="breathing()"
    [src]="src()"
    [alt]="name()"
    width="160"
    height="240"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-60 w-40 shrink-0',
    '[class.-scale-x-100]': "side() === 'RIGHT'",
    '[attr.data-side]': 'side()',
  },
})
export class HeroSprite {
  readonly classCode = input.required<ClassCode>();
  readonly side = input.required<Side>();
  readonly name = input.required<string>();
  readonly breathing = input(true);
  protected readonly src = computed(
    (): HeroSpriteSrc => `assets/sprites/heroes/${this.classCode()}.png`,
  );
}
