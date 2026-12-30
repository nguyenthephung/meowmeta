import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { VictoryPath } from '../../api/run-api';
import type { RunState } from '../../api/run-state';
import { AudioScreenDirective } from '../../audio/audio-screen';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { VICTORY_REASON, runEndView } from '../run-end-view';
import { RUN_END_TEXT } from '../../i18n/strings.vi';

@Component({
  selector: 'mm-victory-choice',
  imports: [AudioScreenDirective],
  templateUrl: './victory-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VictoryChoice {
  protected readonly text = RUN_END_TEXT;
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  readonly busy = input(false);
  readonly message = input<string>();
  readonly chosen = output<VictoryPath>();
  protected readonly view = computed(() => runEndView(this.run(), this.heroClass()));
  protected readonly stats = computed(() => {
    const { round, tally } = this.view();
    return [round, ...tally];
  });
  protected readonly reason = VICTORY_REASON;
}
