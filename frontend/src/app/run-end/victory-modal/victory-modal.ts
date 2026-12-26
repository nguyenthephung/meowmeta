import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RunState } from '../../api/run-state';
import type { HeroClassDef } from '../../catalog/catalog-parser';
import { VICTORY_REASON, runEndView } from '../run-end-view';
@Component({
  selector: 'mm-victory-modal',
  imports: [RouterLink],
  templateUrl: './victory-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VictoryModal {
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  protected readonly view = computed(() => runEndView(this.run(), this.heroClass()));
  protected readonly reason = VICTORY_REASON;
}
