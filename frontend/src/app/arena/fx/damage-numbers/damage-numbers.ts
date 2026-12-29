import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ARENA_TEXT } from '../../../i18n/strings.vi';
import type { Side } from '../../../api/contract';
import type { HitPop } from '../battle-fx';
import {
  CRIT_NUMBER_SCALE,
  critPopScale,
  damageOpacity,
  damageRisePx,
  damageSizeScale,
  numberLook,
  type NumberTone,
} from '../../replay/fx-curves';
const LANE_OFFSET_PX: readonly number[] = [0, -72, 72];
type Tone = NumberTone | 'MISS';
const TONE_CLASS: Readonly<Record<Tone, string>> = {
  HP: 'text-danger damage-outline',
  BLOCK: 'text-link-blue damage-outline',
  HEAL: 'text-ghost-valid damage-outline',
  CRIT: 'text-ember damage-outline-crit',
  MISS: 'text-sand damage-outline',
};
const TEST_ID: Readonly<Record<HitPop['kind'], string>> = {
  HIT: 'damage-number',
  MISS: 'miss-marker',
  HEAL: 'heal-number',
};
function look(pop: HitPop, maxHp: number, age: number, still: boolean) {
  switch (pop.kind) {
    case 'MISS':
      return { tone: 'MISS' as const, text: ARENA_TEXT.miss, scale: 1 };
    case 'HEAL':
      return { ...numberLook(pop), scale: damageSizeScale(pop.amount, maxHp) };
    case 'HIT': {
      const scale = pop.isCrit
        ? still
          ? CRIT_NUMBER_SCALE
          : critPopScale(age)
        : damageSizeScale(pop.amount, maxHp);
      return { ...numberLook(pop), scale };
    }
  }
}
@Component({
  selector: 'mm-damage-numbers',
  templateUrl: './damage-numbers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-x-0 top-0 block h-0' },
})
export class DamageNumbers {
  readonly side = input.required<Side>();
  readonly pops = input.required<readonly HitPop[]>();
  readonly maxHp = input.required<number>();
  readonly tickProgress = input(0);
  readonly reducedMotion = input(false);
  protected readonly shown = computed(() => {
    const progress = this.tickProgress();
    const still = this.reducedMotion();
    return this.pops().map((pop) => {
      const age = pop.ticksSinceAttack + progress;
      const { tone, text, scale } = look(pop, this.maxHp(), age, still);
      return {
        pop,
        text,
        tone,
        toneClass: TONE_CLASS[tone],
        testId: TEST_ID[pop.kind],
        crit: pop.kind === 'HIT' && pop.isCrit,
        amount: pop.kind === 'MISS' ? undefined : pop.amount,
        left: `calc(50% + ${LANE_OFFSET_PX[pop.key % LANE_OFFSET_PX.length]}px)`,
        top: still ? 0 : -damageRisePx(age),
        scale,
        opacity: damageOpacity(age),
      };
    });
  });
}
