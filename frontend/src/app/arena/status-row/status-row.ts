import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Side } from '../../api/contract';
import { ARENA_TEXT, STATUS_RULES } from '../../i18n/strings.vi';
import { NO_STATUS_FX, type StatusFx } from '../fx/battle-fx';
import {
  STATUS_EXPIRE_PX,
  STATUS_ICON_PX,
  STATUS_POP_PX,
  statusNumberRisePx,
} from '../replay/fx-curves';
import type { ShownStatus, StatusStacks } from '../replay/replay-frames';
import type { EndesgaColor } from '../vfx/particle';

export const BUFFS = [
  'HASTE',
  'EMPOWER',
  'REGEN',
  'LUCK',
  'VAMPIRISM',
  'THORNS',
] as const satisfies readonly ShownStatus[];
export type BuffStatus = (typeof BUFFS)[number];
const BUFF_SET: ReadonlySet<string> = new Set(BUFFS);
export function isBuff(status: string): status is BuffStatus {
  return BUFF_SET.has(status);
}
export const DEBUFFS = [
  'POISON',
  'BURN',
  'BLIND',
  'COLD',
] as const satisfies readonly ShownStatus[];

export type DebuffStatus = (typeof DEBUFFS)[number];
const DEBUFF_SET: ReadonlySet<string> = new Set(DEBUFFS);
export function isDebuff(status: string): status is DebuffStatus {
  return DEBUFF_SET.has(status);
}
export const STATUS_NUMBER_COLOR: Readonly<Record<'BURN' | 'POISON' | 'REGEN', EndesgaColor>> = {
  BURN: '#f77622',
  POISON: '#3e8948',
  REGEN: '#63c74d',
};
const WHITE_OUT = 'brightness(0) invert(1)';
/** Statuses with an icon in a row: every one with stacks, plus those shrinking out after their last stack (GDD 7.1 "Status"). */
export function rowStatuses(
  types: readonly ShownStatus[],
  stacks: StatusStacks,
  expireAge: ReadonlyMap<ShownStatus, number>,
): ShownStatus[] {
  return types.filter((type) => stacks[type] > 0 || expireAge.has(type));
}
export type StatusIconSrc = `assets/ui/status/${ShownStatus}.png`;

@Component({
  selector: 'mm-status-row',
  templateUrl: './status-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusRow {
  protected readonly text = ARENA_TEXT;
  readonly side = input.required<Side>();
  readonly group = input.required<keyof typeof ARENA_TEXT.statusGroup>();
  protected readonly label = computed(() => ARENA_TEXT.statusGroup[this.group()]);
  readonly types = input.required<readonly ShownStatus[]>();
  readonly stacks = input.required<StatusStacks>();
  readonly fx = input<StatusFx>(NO_STATUS_FX);
  protected readonly whiteOut = WHITE_OUT;
  protected readonly shown = computed(() => {
    const { popAge, expireAge, numbers } = this.fx();
    return rowStatuses(this.types(), this.stacks(), expireAge).map((type) => {
      const stacks = this.stacks()[type];
      const expiring = stacks === 0;
      const pop = expiring ? undefined : popAge.get(type);
      const sizePx =
        (expiring ? STATUS_EXPIRE_PX[expireAge.get(type) ?? 0] : undefined) ??
        (pop === undefined ? undefined : STATUS_POP_PX[pop]) ??
        STATUS_ICON_PX;
      return {
        type,
        stacks,
        expiring,
        popAge: pop,
        sizePx,
        scale: sizePx === STATUS_ICON_PX ? null : sizePx / STATUS_ICON_PX,
        rule: STATUS_RULES[type],
        src: `assets/ui/status/${type}.png` satisfies StatusIconSrc,
        numbers: numbers
          .filter((number) => number.status === type)
          .map(({ key, amount, age, status }) => ({
            key,
            amount,
            text: status === 'REGEN' ? `+${amount}` : `${amount}`,
            color: STATUS_NUMBER_COLOR[status as keyof typeof STATUS_NUMBER_COLOR],
            top: -statusNumberRisePx(age),
          })),
      };
    });
  });
}
