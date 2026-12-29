import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Side } from '../../api/contract';
import { ARENA_TEXT, STATUS_RULES } from '../../i18n/strings.vi';
import type { ShownStatus, StatusStacks } from '../replay/replay-frames';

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
  protected readonly shown = computed(() =>
    this.types()
      .filter((type) => this.stacks()[type] > 0)
      .map((type) => ({
        type,
        stacks: this.stacks()[type],
        rule: STATUS_RULES[type],
        src: `assets/ui/status/${type}.png` satisfies StatusIconSrc,
      })),
  );
}
