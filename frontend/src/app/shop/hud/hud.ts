import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_HEARTS, TROPHY_GOAL } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import type { HeroClassDef } from '../../catalog/catalog-parser';

@Component({
  selector: 'mm-hud',
  imports: [RouterLink],
  templateUrl: './hud.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hud {
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();
  readonly openRecipeBook = output();

  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophyGoal = TROPHY_GOAL;
}
