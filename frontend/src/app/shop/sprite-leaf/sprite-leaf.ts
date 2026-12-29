import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { REST_STAGGER_MS, type RestLook } from '../rarity-rest';
import type { SpriteSrc } from '../piece-style';
const px = (value: number | undefined) => (value === undefined ? null : `${value}px`);
const ms = (value: number | undefined) => (value === undefined ? null : `${value}ms`);
/** The leaf that draws an item sprite as a background, so its pseudo-elements can carry the idle Rarity effect (GDD 7.1.1 "Bậc Rarity lúc nghỉ"). */
@Component({
  selector: 'mm-sprite-leaf',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sprite-leaf pixelated',
    '[class.rest-live]': 'live() && rest() !== undefined',
    '[style.width.px]': 'width()',
    '[style.height.px]': 'height()',
    '[style.background-image]': 'image()',
    '[style.--sprite]': 'rest() === undefined ? null : image()',
    '[attr.data-sprite-src]': 'src()',
    '[attr.data-rest]': 'rest()?.rarity',
    '[attr.data-rest-dots]': 'rest()?.dotColor === undefined ? null : rest()?.dots',
    '[style.--rest-stripe]': 'rest()?.secondStripe',
    '[style.--rest-tile]': 'tile()',
    '[style.--rest-tile-top]': 'tileTop()',
    '[style.--rest-from]': 'shineFrom()',
    '[style.--rest-step]': 'shineStep()',
    '[style.--rest-dot-color]': 'rest()?.dotColor',
    '[style.--rest-dot-quarter]': 'quarterDots()',
    '[style.--rest-dot-x]': 'dotStepX()',
    '[style.--rest-dot-y]': 'dotStepY()',
    '[style.--rest-shine-anim]': 'live() ? rest()?.keyframes : null',
    '[style.--rest-every]': 'every()',
    '[style.--rest-dot-anim]': 'dotAnimation()',
    '[style.--rest-loop]': 'loop()',
    '[style.--rest-delay]': 'delay()',
  },
})
export class SpriteLeaf {
  readonly src = input.required<SpriteSrc>();
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly rest = input<RestLook>();
  readonly live = input(false);
  protected readonly image = computed(() => `url(${this.src()})`);
  protected readonly tile = computed(() => px(this.rest()?.tilePx));
  protected readonly tileTop = computed(() => px(this.rest()?.tileTopPx));
  protected readonly shineFrom = computed(() => px(this.rest()?.shineFromPx));
  protected readonly shineStep = computed(() => px(this.rest()?.shineStepPx));
  protected readonly dotStepX = computed(() => px(this.rest()?.dotStepXPx));
  protected readonly dotStepY = computed(() => px(this.rest()?.dotStepYPx));
  protected readonly quarterDots = computed(() => {
    const rest = this.rest();
    return rest?.dots === 4 ? rest.dotColor : 'transparent';
  });
  private readonly running = computed(() => (this.live() ? this.rest() : undefined));
  protected readonly every = computed(() => ms(this.running()?.shineEveryMs));
  protected readonly loop = computed(() => ms(this.running()?.dotLoopMs));
  protected readonly dotAnimation = computed(() =>
    this.running()?.dotColor === undefined ? null : 'rest-dot',
  );
  protected readonly delay = computed(() => {
    const rest = this.running();
    return rest === undefined ? null : ms(-rest.index * REST_STAGGER_MS);
  });
}
