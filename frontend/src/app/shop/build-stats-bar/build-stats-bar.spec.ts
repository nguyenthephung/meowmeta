import { TestBed } from '@angular/core/testing';
import type { BuildStats } from '../../api/run-state';
import { BuildStatsBar, formatPerSecond } from './build-stats-bar';

function render(stats: BuildStats) {
  const fixture = TestBed.createComponent(BuildStatsBar);
  fixture.componentRef.setInput('stats', stats);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const shown = (testId: string) =>
    root.querySelector(`[data-testid="${testId}"] strong`)?.textContent?.trim() ?? '';
  return {
    dps: shown('stat-dps'),
    use: shown('stat-stamina-use'),
    regen: shown('stat-stamina-regen'),
    red:
      root.querySelector('[data-testid="stamina-bar"]')?.getAttribute('data-over-budget') ===
      'true',
  };
}

function stamina(use: number, regen: number): BuildStats {
  return { dpsMilli: 0, staminaUseMilliPerSec: use, staminaRegenMilliPerSec: regen };
}

describe('formatPerSecond', () => {
  it.each([
    [11_111, '11.1'],
    [1_600, '1.6'],
    [1_000, '1.0'],
    [0, '0.0'],
    [1_049, '1.0'],
    [1_050, '1.1'],
    [666, '0.7'],
    [123_456, '123.5'],
  ])('shows %i milli per second as %s', (milli, shown) => {
    expect(formatPerSecond(milli)).toBe(shown);
  });
});

describe('BuildStatsBar', () => {
  it('shows DPS and stamina per second with one decimal', () => {
    expect(
      render({ dpsMilli: 11_111, staminaUseMilliPerSec: 1_600, staminaRegenMilliPerSec: 1_000 }),
    ).toEqual({ dps: '11.1', use: '1.6', regen: '1.0', red: true });
  });

  it.each([
    [1004, 1000],
    [1000, 1004],
    [1000, 1000],
    [666, 667],
    [873, 1000],
    [5000, 4999],
    [1060, 1040],
  ])('never shows use %i and regen %i milli/s in an order the bar colour denies', (use, regen) => {
    const shown = render(stamina(use, regen));
    if (shown.red) expect(Number(shown.use)).toBeGreaterThanOrEqual(Number(shown.regen));
    else expect(Number(shown.use)).toBeLessThanOrEqual(Number(shown.regen));
  });
});
