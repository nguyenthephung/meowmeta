import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FTUE_TEXT } from '../../i18n/strings.vi';
import { FTUE_TOTAL_STEPS, type FtueStep } from './ftue-state';

@Component({
  selector: 'mm-ftue-coach',
  templateUrl: './ftue-coach.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FtueCoach {
  readonly step = input.required<FtueStep>();
  readonly next = output<void>();
  readonly skip = output<void>();

  protected readonly text = FTUE_TEXT;
  protected readonly totalSteps = FTUE_TOTAL_STEPS;
  protected readonly content = computed(() => FTUE_TEXT.steps[this.step()]);
  protected readonly isLastStep = computed(() => this.step() === FTUE_TOTAL_STEPS);
}
