import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { GRID_COLUMNS, GRID_ROWS } from '../../api/contract-limits';
import type { Backpack } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import type { GridPoint } from '../../grid-geometry/polyomino';
import type { Ghost } from '../interaction/drag-scene';
import { clientPoint, gridCellAt, PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { CELL_PX, RARITY_BORDER, TAG_FILL } from '../piece-style';
import { RecipeLines } from '../recipe-lines/recipe-lines';
import { backpackView, type LinkView, type StarPreview } from './backpack-view';

export interface GridGrab {
  readonly cell: GridPoint;
  readonly event: PointerEvent;
}

@Component({
  selector: 'mm-backpack-grid',
  imports: [RecipeLines],
  templateUrl: './backpack-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackpackGrid {
  readonly backpack = input.required<Backpack>();
  readonly catalog = input.required<GameCatalog>();
  readonly preview = input<StarPreview>();
  readonly ghost = input<Ghost>();
  readonly holding = input(false);
  readonly bagMode = input(false);

  readonly grab = output<GridGrab>();
  readonly toggleLock = output<LinkView>();

  private readonly hoveredCell = signal<GridPoint | undefined>(undefined);

  protected readonly view = computed(() =>
    backpackView(this.backpack(), this.catalog(), this.preview()),
  );
  protected readonly tooltip = computed(() => {
    const cell = this.hoveredCell();
    if (cell === undefined || this.holding() || this.bagMode()) return undefined;
    return this.view().items.find((item) =>
      item.cells.some(({ x, y }) => x === cell.x && y === cell.y),
    );
  });
  protected readonly cellPx = CELL_PX;
  protected readonly gap = 2;
  protected readonly widthPx = GRID_COLUMNS * CELL_PX;
  protected readonly heightPx = GRID_ROWS * CELL_PX;
  protected readonly rarityBorder = RARITY_BORDER;
  protected readonly tagFill = TAG_FILL;

  protected onPointerDown(event: PointerEvent, grid: HTMLElement): void {
    if (event.button !== PRIMARY_BUTTON) return;
    this.grab.emit({ cell: gridCellAt(grid, clientPoint(event)), event });
  }

  protected onHover(event: PointerEvent, grid: HTMLElement): void {
    this.hoveredCell.set(gridCellAt(grid, clientPoint(event)));
  }

  protected onLeave(): void {
    this.hoveredCell.set(undefined);
  }
}
