import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RunState } from '../../api/run-state';
import { AudioScreenDirective } from '../../audio/audio-screen';
import { RoundTally } from '../../round-result/round-tally/round-tally';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { gameOverReason, runEndView } from '../run-end-view';
import { COMMON_TEXT, RUN_END_TEXT } from '../../i18n/strings.vi';
@Component({
  selector: 'mm-game-over-summary',
  imports: [RouterLink, RoundTally, AudioScreenDirective],
  templateUrl: './game-over-summary.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GameOverSummary {
  protected readonly text = RUN_END_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  protected readonly view = computed(() => runEndView(this.run(), this.heroClass()));
  protected readonly reason = computed(() => gameOverReason(this.run()));
}
