import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Side } from '../../../api/contract';
import { DAMAGE_NUMBER_TICKS, type HitPop } from '../battle-fx';

const LANE_OFFSET_PX: readonly number[] = [0, -72, 72];
const RISE_PX_PER_TICK = 4;
const POP_SCALE: readonly number[] = [1.35, 1.15];
const FADING_TICKS = 2;

@Component({
  selector: 'mm-damage-numbers',
  templateUrl: './damage-numbers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-x-0 top-0 block h-0' },
})
export class DamageNumbers {
  readonly side = input.required<Side>();
  readonly pops = input.required<readonly HitPop[]>();
  protected readonly shown = computed(() =>
    this.pops().map((pop) => ({
      pop,
      text: pop.kind === 'MISS' ? 'Trượt' : pop.isCrit ? `${pop.amount}!` : `${pop.amount}`,
      crit: pop.kind === 'HIT' && pop.isCrit,
      amount: pop.kind === 'HIT' ? pop.amount : undefined,
      left: `calc(50% + ${LANE_OFFSET_PX[pop.key % LANE_OFFSET_PX.length]}px)`,
      top: -RISE_PX_PER_TICK * pop.ticksSinceAttack,
      scale: POP_SCALE[pop.ticksSinceAttack] ?? 1,
      opacity: pop.ticksSinceAttack >= DAMAGE_NUMBER_TICKS - FADING_TICKS ? 0.5 : 1,
    })),
  );
}
