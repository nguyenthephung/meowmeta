import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { craftLines, type CraftResult } from './craft-overlay-view';

@Component({
  selector: 'mm-craft-overlay',
  templateUrl: './craft-overlay.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CraftOverlay {
  readonly crafted = input.required<readonly CraftResult[]>();
  readonly catalog = input.required<GameCatalog>();
  readonly closed = output();
  protected readonly lines = computed(() => craftLines(this.crafted(), this.catalog()));
}
