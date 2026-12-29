import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BuildStats } from '../../api/run-state';
import { BUILD_STATS_TEXT } from '../../i18n/strings.vi';

const SHOWN_DIGITS = 1;
const perSecond = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: SHOWN_DIGITS,
  maximumFractionDigits: SHOWN_DIGITS,
  useGrouping: false,
});

export function formatPerSecond(milli: number): string {
  return perSecond.format(milli / 1000);
}

@Component({
  selector: 'mm-build-stats-bar',
  templateUrl: './build-stats-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shrink-0' },
})
export class BuildStatsBar {
  readonly stats = input.required<BuildStats>();
  protected readonly text = BUILD_STATS_TEXT;

  protected readonly dps = computed(() => formatPerSecond(this.stats().dpsMilli));
  protected readonly staminaUse = computed(() =>
    formatPerSecond(this.stats().staminaUseMilliPerSec),
  );
  protected readonly staminaRegen = computed(() =>
    formatPerSecond(this.stats().staminaRegenMilliPerSec),
  );
  protected readonly overBudget = computed(
    () => this.stats().staminaUseMilliPerSec > this.stats().staminaRegenMilliPerSec,
  );
  protected readonly usePercent = computed(() => {
    const { staminaUseMilliPerSec: use, staminaRegenMilliPerSec: regen } = this.stats();
    return use >= regen ? 100 : Math.round((use * 100) / regen);
  });
}
