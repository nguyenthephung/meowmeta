import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GridSnapshot } from '../../api/battle-replay';
import type { Side } from '../../api/contract';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { RARITY_BORDER } from '../../shop/piece-style';
import { arenaBackpackView, type BattleCellPx } from './arena-backpack-view';

@Component({
  selector: 'mm-arena-backpack',
  templateUrl: './arena-backpack.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArenaBackpack {
  readonly grid = input.required<GridSnapshot>();
  readonly catalog = input.required<GameCatalog>();
  readonly cellPx = input.required<BattleCellPx>();
  readonly side = input.required<Side>();
  protected readonly view = computed(() =>
    arenaBackpackView(this.grid(), this.catalog(), this.cellPx()),
  );
  protected readonly rarityBorder = RARITY_BORDER;
  protected readonly gap = 2;
}
