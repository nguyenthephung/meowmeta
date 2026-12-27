import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';
import type { MarketRect } from '../market-layout';
interface TarpPlay {
  readonly id: number;
  readonly kind: 'OPEN' | 'SWEEP';
}
@Component({
  selector: 'mm-roll-tarp',
  templateUrl: './roll-tarp.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RollTarp {
  readonly sweeps = input.required<number>();
  readonly rect = input.required<MarketRect>();
  private readonly reduced = inject(REDUCED_MOTION);
  protected readonly play = linkedSignal<number, TarpPlay | undefined>({
    source: this.sweeps,
    computation: (id, previous) =>
      this.reduced() ? undefined : { id, kind: previous === undefined ? 'OPEN' : 'SWEEP' },
  });
  protected readonly plays = computed(() => {
    const play = this.play();
    return play === undefined ? [] : [play];
  });
}
