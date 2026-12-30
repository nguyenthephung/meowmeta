import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ClassCode, Side } from '../../api/contract';
import { MAX_MILLI_STAMINA } from '../../api/contract-limits';
import { NO_STATUS_FX, type StatusFx } from '../fx/battle-fx';
import type { HeroFrame } from '../replay/replay-frames';
import { BUFFS, DEBUFFS, StatusRow, type DebuffStatus } from '../status-row/status-row';
import type { EndesgaColor } from '../vfx/particle';
import { ARENA_TEXT } from '../../i18n/strings.vi';

const MILLI_PER_TENTH = 100;
const TENTHS_PER_STAMINA = 10;

export function staminaText(milliStamina: number): string {
  return (Math.floor(milliStamina / MILLI_PER_TENTH) / TENTHS_PER_STAMINA).toFixed(1);
}

export interface HealthLook {
  readonly drainHp: number;
  readonly fresh: boolean;
  readonly shiftPx: number;
}
export const DEBUFF_FLASH_COLOR: Readonly<Record<DebuffStatus, EndesgaColor>> = {
  BURN: '#f77622',
  POISON: '#3e8948',
  COLD: '#2ce8f5',
  BLIND: '#68386c',
};
const FLASH_BORDER_PX = 4;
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
  readonly health = input.required<HealthLook>();
  readonly statusFx = input<StatusFx>(NO_STATUS_FX);
  readonly rarityRim = input<EndesgaColor>();
  protected readonly buffs = BUFFS;
  protected readonly debuffs = DEBUFFS;
  protected readonly maxStamina = MAX_MILLI_STAMINA;
  protected readonly hpPercent = computed(() => percent(this.hero().hp, this.hero().maxHp));
  protected readonly drainPercent = computed(() =>
    percent(this.health().drainHp, this.hero().maxHp),
  );
  protected readonly flashOutline = computed(() => {
    const debuff = this.statusFx().debuffFlash;
    const color = debuff === undefined ? this.rarityRim() : DEBUFF_FLASH_COLOR[debuff];
    return color === undefined ? null : `${FLASH_BORDER_PX}px solid ${color}`;
  });
  protected readonly staminaPercent = computed(() =>
    percent(this.hero().milliStamina, MAX_MILLI_STAMINA),
  );
  protected readonly stamina = computed(() => staminaText(this.hero().milliStamina));
}
