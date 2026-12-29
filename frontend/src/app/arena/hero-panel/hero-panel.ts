import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ClassCode, Side } from '../../api/contract';
import { MAX_MILLI_STAMINA } from '../../api/contract-limits';
import type { HeroFrame } from '../replay/replay-frames';
import { BUFFS, DEBUFFS, StatusRow } from '../status-row/status-row';
import { ARENA_TEXT } from '../../i18n/strings.vi';

const MILLI_PER_TENTH = 100;
const TENTHS_PER_STAMINA = 10;

export function staminaText(milliStamina: number): string {
  return (Math.floor(milliStamina / MILLI_PER_TENTH) / TENTHS_PER_STAMINA).toFixed(1);
}

function percent(value: number, max: number): number {
  return max === 0 ? 0 : (value * 100) / max;
}

@Component({
  selector: 'mm-hero-panel',
  imports: [StatusRow],
  templateUrl: './hero-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroPanel {
  protected readonly text = ARENA_TEXT;
  readonly side = input.required<Side>();
  readonly name = input.required<string>();
  readonly kind = input.required<string>();
  readonly classCode = input.required<ClassCode>();
  readonly hero = input.required<HeroFrame>();
  readonly drainHp = input.required<number>();
  protected readonly buffs = BUFFS;
  protected readonly debuffs = DEBUFFS;
  protected readonly maxStamina = MAX_MILLI_STAMINA;
  protected readonly hpPercent = computed(() => percent(this.hero().hp, this.hero().maxHp));
  protected readonly drainPercent = computed(() => percent(this.drainHp(), this.hero().maxHp));
  protected readonly staminaPercent = computed(() =>
    percent(this.hero().milliStamina, MAX_MILLI_STAMINA),
  );
  protected readonly stamina = computed(() => staminaText(this.hero().milliStamina));
}
