import { TestBed } from '@angular/core/testing';
import type { BuildStats } from '../../api/run-state';
import { BuildStatsBar } from './build-stats-bar';

function render(stats: BuildStats) {
  const fixture = TestBed.createComponent(BuildStatsBar);
  fixture.componentRef.setInput('stats', stats);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const shown = (testId: string) =>
    root.querySelector(`[data-testid="${testId}"] strong`)?.textContent?.trim() ?? '';
  return {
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

describe('BuildStatsBar', () => {
  it('shows a stamina use just over regen as a larger number while the bar is red', () => {
    expect(render(stamina(1004, 1000))).toEqual({ use: '1.004', regen: '1.000', red: true });
  });

  it.each([
    [1004, 1000],
    [1000, 1004],
    [1000, 1000],
    [666, 667],
    [873, 1000],
    [5000, 4999],
  ])(
    'shows use %i and regen %i milli/s as numbers that agree with the bar colour',
    (use, regen) => {
      const shown = render(stamina(use, regen));
      expect(shown.red).toBe(Number(shown.use) > Number(shown.regen));
    },
  );
});
