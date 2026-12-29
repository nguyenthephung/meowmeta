import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { ROPE_HINT_MS, ROPE_HOLD_MS, ROPE_JERK, ROPE_NUDGE, ropePull } from '../rope-pull';
import { MARKET_TEXT } from '../../../i18n/strings.vi';
interface Pull {
  readonly pointerId: number;
  readonly startY: number;
  readonly dy: number;
}
type Shake = typeof ROPE_JERK | typeof ROPE_NUDGE;
const CORD_PX = 80;
const TAG_TOP_PX = 56;
const TASSEL_TOP_PX = 96;
const HOLD_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);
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
  readonly locked = input(false);
  readonly roll = output();
  readonly refused = output();
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly skin = viewChild.required<ElementRef<HTMLElement>>('skin');
  private readonly pull = signal<Pull | undefined>(undefined);
  private hold: ReturnType<typeof setTimeout> | 'FIRED' | undefined;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly hinting = signal(false);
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
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.dropHold();
      clearTimeout(this.hintTimer);
    });
  }
  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== PRIMARY_BUTTON || this.locked()) return;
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
    if (released.fires) this.tug();
    else if (released.stretchPx === 0) this.hint();
  }
  protected onPointerCancel(): void {
    this.pull.set(undefined);
  }
  protected onKeyDown(event: KeyboardEvent): void {
    if (!HOLD_KEYS.has(event.key)) return;
    event.preventDefault();
    if (event.repeat || this.hold !== undefined || this.locked()) return;
    this.hold = setTimeout(() => {
      this.hold = 'FIRED';
      this.tug();
    }, ROPE_HOLD_MS);
  }
  protected onKeyUp(event: KeyboardEvent): void {
    if (!HOLD_KEYS.has(event.key) || this.hold === undefined) return;
    const fired = this.hold === 'FIRED';
    this.dropHold();
    if (!fired) this.hint();
  }
  protected onBlur(): void {
    this.dropHold();
  }
  private dropHold(): void {
    if (this.hold !== 'FIRED') clearTimeout(this.hold);
    this.hold = undefined;
  }
  private hint(): void {
    this.shake(ROPE_NUDGE);
    this.hinting.set(true);
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hinting.set(false), ROPE_HINT_MS);
  }
  private tug(): void {
    if (this.affordable()) {
      this.roll.emit();
      return;
    }
    this.refused.emit();
    this.shake(ROPE_JERK);
  }
  private shake({ keyframes, durationMs, easing }: Shake): void {
    if (this.reduced()) return;
    this.skin().nativeElement.animate([...keyframes], { duration: durationMs, easing });
  }
}
