import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { GRID_COLUMNS, GRID_ROWS } from '../../grid-geometry/polyomino';
import type { LinkView } from '../backpack-grid/backpack-view';
import { CELL_PX } from '../piece-style';

const LOCK_BUTTON_PX = 20;

/** L3 recipe lines (GDD 2.3): gold crafts after the battle, blue does not; the button on a line toggles its Lock. */
@Component({
  selector: 'mm-recipe-lines',
  templateUrl: './recipe-lines.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeLines {
  readonly links = input.required<readonly LinkView[]>();
  readonly interactive = input(true);
  readonly toggleLock = output<LinkView>();

  protected readonly cellPx = CELL_PX;
  protected readonly widthPx = GRID_COLUMNS * CELL_PX;
  protected readonly heightPx = GRID_ROWS * CELL_PX;
  protected readonly buttonPx = LOCK_BUTTON_PX;

  protected midpoint(link: LinkView, axis: 'x' | 'y'): number {
    return ((link.from[axis] + link.to[axis]) / 2) * CELL_PX - LOCK_BUTTON_PX / 2;
  }
}
