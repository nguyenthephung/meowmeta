import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { SpriteLeaf } from '../sprite-leaf/sprite-leaf';
import type { InstanceId } from '../../api/contract';
import { GRID_COLUMNS, GRID_ROWS } from '../../api/contract-limits';
import type { Backpack } from '../../api/run-state';
import type { GameCatalog, ItemDef } from '../../catalog/catalog-parser';
import { placeShape, type GridPoint } from '../../grid-geometry/polyomino';
import type { Ghost } from '../interaction/drag-scene';
import {
  clientPoint,
  gridCellAt,
  PRIMARY_BUTTON,
  type ClientPoint,
} from '../interaction/pointer-drag';
import {
  craftPartners,
  projectedCraftLines,
  type CraftHintKind,
  type ProjectedCraftLine,
} from '../market/craft-hint';
import { CELL_PX } from '../piece-style';
import { pieceDef } from '../board';
import { RecipeLines } from '../recipe-lines/recipe-lines';
import type { RecipeCode } from '../discovered-recipes';
import { ItemTooltip } from '../tooltip/item-tooltip';
import { tooltipView, type TooltipAnchor } from '../tooltip/tooltip-view';
import {
  backpackView,
  type Box,
  type LinkView,
  type StarFocus,
  type StarPreview,
} from './backpack-view';
import { SHOP_TEXT } from '../../i18n/strings.vi';

interface GridHover {
  readonly cell: GridPoint;
  readonly origin: ClientPoint;
  readonly viewport: TooltipAnchor['viewport'];
}

export interface GridGrab {
  readonly cell: GridPoint;
  readonly event: PointerEvent;
}

@Component({
  selector: 'mm-backpack-grid',
  imports: [RecipeLines, ItemTooltip, SpriteLeaf],
  templateUrl: './backpack-grid.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative' },
})
export class BackpackGrid {
  protected readonly text = SHOP_TEXT;
  protected readonly still = inject(REDUCED_MOTION);
  readonly backpack = input.required<Backpack>();
  readonly catalog = input.required<GameCatalog>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly preview = input<StarPreview>();
  readonly heldItem = input<ItemDef>();
  readonly ghost = input<Ghost>();
  readonly holding = input(false);
  readonly bagMode = input(false);
  readonly lattice = input(false);

  readonly grab = output<GridGrab>();
  readonly toggleLock = output<LinkView>();

  private readonly hover = signal<GridHover | undefined>(undefined);

  private readonly hoveredItemId = computed((): InstanceId | undefined => {
    const hover = this.hover();
    if (hover === undefined || this.holding() || this.bagMode()) return undefined;
    const { cell } = hover;
    const catalog = this.catalog();
    return this.backpack().items.find((placed) => {
      const def = catalog.items.get(placed.itemCode);
      if (def === undefined) return false;
      return placeShape({
        cells: def.cells,
        rotation: placed.rotation,
        anchor: placed.anchor,
      }).some(({ x, y }) => x === cell.x && y === cell.y);
    })?.itemInstanceId;
  });

  private readonly starFocus = computed((): StarFocus | undefined => {
    if (this.bagMode()) return undefined;
    const held = this.heldItem();
    if (this.holding() && held !== undefined) {
      const preview = this.preview();
      return {
        kind: 'HOLDING',
        tags: held.tags,
        ...(preview === undefined ? {} : { preview }),
      };
    }
    const hoveredId = this.hoveredItemId();
    return hoveredId === undefined ? undefined : { kind: 'HOVER', itemId: hoveredId };
  });

  protected readonly view = computed(() =>
    backpackView(this.backpack(), this.catalog(), this.starFocus()),
  );
  protected readonly craftHints = computed((): ReadonlyMap<InstanceId, CraftHintKind> => {
    const held = this.heldItem();
    if (!this.holding() || this.bagMode() || held === undefined) return new Map();
    return craftPartners(held.code, this.backpack(), this.catalog().recipes, this.discovered())
      .grid;
  });
  protected readonly projectedLines = computed((): readonly ProjectedCraftLine[] => {
    const ghost = this.ghost();
    const hints = this.craftHints();
    if (ghost === undefined || !ghost.valid || hints.size === 0) return [];
    return projectedCraftLines(ghost.cells, this.view().items, hints, this.preview()?.displaced);
  });
  protected readonly tooltip = computed(() => {
    const hover = this.hover();
    if (hover === undefined || this.holding() || this.bagMode()) return undefined;
    const { cell, origin, viewport } = hover;
    const item = this.view().items.find((candidate) =>
      candidate.cells.some(({ x, y }) => x === cell.x && y === cell.y),
    );
    if (item === undefined) return undefined;
    const { box } = item;
    const anchor: TooltipAnchor = {
      rect: {
        left: origin.x + box.x * CELL_PX,
        top: origin.y + box.y * CELL_PX,
        right: origin.x + (box.x + box.width) * CELL_PX,
        bottom: origin.y + (box.y + box.height) * CELL_PX,
      },
      viewport,
    };
    return {
      view: tooltipView(
        pieceDef(this.catalog(), item.code),
        this.catalog().recipes,
        this.discovered(),
      ),
      anchor,
      stars: item.stars,
    };
  });
  protected readonly cellPx = CELL_PX;
  protected readonly widthPx = GRID_COLUMNS * CELL_PX;
  protected readonly heightPx = GRID_ROWS * CELL_PX;

  protected pivotOf(box: Box): string {
    return `${(box.x + box.width / 2) * CELL_PX}px ${(box.y + box.height / 2) * CELL_PX}px`;
  }

  protected onPointerDown(event: PointerEvent, grid: HTMLElement): void {
    if (event.button !== PRIMARY_BUTTON) return;
    this.grab.emit({ cell: gridCellAt(grid, clientPoint(event)), event });
  }

  protected onHover(event: PointerEvent, grid: HTMLElement): void {
    const rect = grid.getBoundingClientRect();
    const root = grid.ownerDocument.documentElement;
    this.hover.set({
      cell: gridCellAt(grid, clientPoint(event)),
      origin: { x: rect.left + grid.clientLeft, y: rect.top + grid.clientTop },
      viewport: { width: root.clientWidth, height: root.clientHeight },
    });
  }

  protected onLeave(): void {
    this.hover.set(undefined);
  }
}
