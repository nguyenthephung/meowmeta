import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Side } from '../../api/contract';
import { STATUS_RULES } from '../../i18n/strings.vi';
import type { ShownStatus, StatusStacks } from '../replay/replay-frames';

export const BUFFS = [
  'HASTE',
  'EMPOWER',
  'REGEN',
  'LUCK',
  'VAMPIRISM',
  'THORNS',
] as const satisfies readonly ShownStatus[];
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
  readonly side = input.required<Side>();
  readonly label = input.required<string>();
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
