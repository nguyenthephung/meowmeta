import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Backpack } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { GRID_COLUMNS, GRID_ROWS } from '../../grid-geometry/polyomino';
import { CELL_PX, RARITY_BORDER, TAG_FILL } from '../piece-style';
import { backpackView } from './backpack-view';

@Component({
  selector: 'mm-backpack-grid',
  templateUrl: './backpack-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackpackGrid {
  readonly backpack = input.required<Backpack>();
  readonly catalog = input.required<GameCatalog>();

  protected readonly view = computed(() => backpackView(this.backpack(), this.catalog()));
  protected readonly cellPx = CELL_PX;
  protected readonly gap = 2;
  protected readonly widthPx = GRID_COLUMNS * CELL_PX;
  protected readonly heightPx = GRID_ROWS * CELL_PX;
  protected readonly rarityBorder = RARITY_BORDER;
  protected readonly tagFill = TAG_FILL;
}
