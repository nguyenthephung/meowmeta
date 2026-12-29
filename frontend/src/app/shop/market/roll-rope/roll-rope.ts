import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { rollPrice, type ShopState } from '../../../api/run-state';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';
import { PRIMARY_BUTTON } from '../../interaction/pointer-drag';
import { ROPE_JERK, ropePull } from '../rope-pull';
import { MARKET_TEXT } from '../../../i18n/strings.vi';
interface Pull {
  readonly pointerId: number;
  readonly startY: number;
  readonly dy: number;
}
const CORD_PX = 80;
const TAG_TOP_PX = 56;
const TASSEL_TOP_PX = 96;
@Component({
  selector: 'mm-roll-rope',
  templateUrl: './roll-rope.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '(document:pointermove)': 'onPointerMove($event)',
    '(document:pointerup)': 'onPointerUp($event)',
    '(document:pointercancel)': 'onPointerCancel()',
  },
})
export class RollRope {
  protected readonly text = MARKET_TEXT;
  readonly shop = input.required<ShopState>();
  readonly gold = input.required<number>();
  readonly roll = output();
  readonly refused = output();
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly skin = viewChild.required<ElementRef<HTMLElement>>('skin');
  private readonly pull = signal<Pull | undefined>(undefined);
  private pulledBeforeClick = false;
  protected readonly price = computed(() => rollPrice(this.shop()));
  protected readonly free = computed(() => this.shop().freeRolls > 0);
  protected readonly affordable = computed(() => this.gold() >= this.price());
  private readonly stretch = computed(() => {
    const pull = this.pull();
    return pull === undefined || this.reduced() ? 0 : ropePull(pull.dy).stretchPx;
  });
  protected readonly cordPx = computed(() => CORD_PX + this.stretch());
  protected readonly tagTop = computed(() => TAG_TOP_PX + this.stretch());
  protected readonly tasselTop = computed(() => TASSEL_TOP_PX + this.stretch());
  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== PRIMARY_BUTTON) return;
    this.pulledBeforeClick = false;
    this.pull.set({ pointerId: event.pointerId, startY: event.clientY, dy: 0 });
  }
  protected onPointerMove(event: PointerEvent): void {
    const pull = this.pull();
    if (pull?.pointerId !== event.pointerId) return;
    this.pull.set({ ...pull, dy: event.clientY - pull.startY });
  }
  protected onPointerUp(event: PointerEvent): void {
    const pull = this.pull();
    if (pull?.pointerId !== event.pointerId) return;
    this.pull.set(undefined);
    const released = ropePull(event.clientY - pull.startY);
    if (released.stretchPx === 0) return;
    this.pulledBeforeClick = true;
    if (released.fires) this.tug();
  }
  protected onPointerCancel(): void {
    this.pull.set(undefined);
  }
  protected onKeyDown(): void {
    this.pulledBeforeClick = false;
  }
  protected onClick(): void {
    if (this.pulledBeforeClick) {
      this.pulledBeforeClick = false;
      return;
    }
    this.tug();
  }
  private tug(): void {
    if (this.affordable()) {
      this.roll.emit();
      return;
    }
    this.refused.emit();
    if (this.reduced()) return;
    this.skin().nativeElement.animate([...ROPE_JERK.keyframes], {
      duration: ROPE_JERK.durationMs,
      easing: ROPE_JERK.easing,
    });
  }
}
