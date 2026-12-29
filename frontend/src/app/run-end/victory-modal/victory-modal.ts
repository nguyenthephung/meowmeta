import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RunState } from '../../api/run-state';
import { AudioScreenDirective } from '../../audio/audio-screen';
import { RoundTally } from '../../round-result/round-tally/round-tally';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { VICTORY_REASON, runEndView } from '../run-end-view';
import { COMMON_TEXT, RUN_END_TEXT } from '../../i18n/strings.vi';
@Component({
  selector: 'mm-victory-modal',
  imports: [RouterLink, RoundTally, AudioScreenDirective],
  templateUrl: './victory-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VictoryModal {
  protected readonly text = RUN_END_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  protected readonly view = computed(() => runEndView(this.run(), this.heroClass()));
  protected readonly reason = VICTORY_REASON;
}
