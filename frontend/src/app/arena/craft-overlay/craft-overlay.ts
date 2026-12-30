import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { craftLines, type CraftResult } from './craft-overlay-view';
import { COMMON_TEXT, CRAFT_TEXT } from '../../i18n/strings.vi';

@Component({
  selector: 'mm-craft-overlay',
  templateUrl: './craft-overlay.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CraftOverlay {
  protected readonly text = CRAFT_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly crafted = input.required<readonly CraftResult[]>();
  readonly catalog = input.required<GameCatalog>();
  readonly closed = output();
  protected readonly lines = computed(() => craftLines(this.crafted(), this.catalog()));
}
