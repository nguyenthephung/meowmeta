import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { RunState } from '../../api/run-state';
import type { HeroClassDef } from '../../catalog/catalog-parser';

const MAX_HEARTS = 5;
export const TROPHY_GOAL = 10;

@Component({
  selector: 'mm-hud',
  imports: [RouterLink],
  templateUrl: './hud.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hud {
  readonly run = input.required<RunState>();
  readonly heroClass = input.required<HeroClassDef>();

  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophyGoal = TROPHY_GOAL;
}
