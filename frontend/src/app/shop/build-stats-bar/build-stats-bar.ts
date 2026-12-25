import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BuildStats } from '../../api/run-state';

const MILLI_DIGITS = 3;
const perSecond = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: MILLI_DIGITS,
  maximumFractionDigits: MILLI_DIGITS,
});

export function formatMilli(milli: number): string {
  return perSecond.format(milli / 1000);
}

@Component({
  selector: 'mm-build-stats-bar',
  templateUrl: './build-stats-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuildStatsBar {
  readonly stats = input.required<BuildStats>();

  protected readonly dps = computed(() => formatMilli(this.stats().dpsMilli));
  protected readonly staminaUse = computed(() => formatMilli(this.stats().staminaUseMilliPerSec));
  protected readonly staminaRegen = computed(() =>
    formatMilli(this.stats().staminaRegenMilliPerSec),
  );
  protected readonly overBudget = computed(
    () => this.stats().staminaUseMilliPerSec > this.stats().staminaRegenMilliPerSec,
  );
  protected readonly usePercent = computed(() => {
    const { staminaUseMilliPerSec: use, staminaRegenMilliPerSec: regen } = this.stats();
    return use >= regen ? 100 : Math.round((use * 100) / regen);
  });
}
