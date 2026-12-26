import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GridSnapshot } from '../../api/battle-replay';
import type { InstanceId, Side } from '../../api/contract';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { RARITY_BORDER } from '../../shop/piece-style';
import type { ItemFx } from '../fx/battle-fx';
import {
  RING_STEPS_PER_CELL,
  arenaBackpackView,
  ringShades,
  type BattleCellPx,
} from './arena-backpack-view';

const BOUNCE_LIFT_STEPS: readonly number[] = [4, 2];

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
  readonly fx = input.required<ReadonlyMap<InstanceId, ItemFx>>();
  protected readonly view = computed(() =>
    arenaBackpackView(this.grid(), this.catalog(), this.cellPx()),
  );
  protected readonly items = computed(() => {
    const cellPx = this.cellPx();
    const fx = this.fx();
    return this.view().items.map((item) => {
      const itemFx = fx.get(item.id);
      if (itemFx === undefined) throw new Error(`no battle effects for item ${item.id}`);
      const { ringPermille, bounceAge, outOfStamina } = itemFx;
      const liftSteps = bounceAge === undefined ? 0 : (BOUNCE_LIFT_STEPS[bounceAge] ?? 0);
      return {
        item,
        ringPermille,
        shades: ringPermille === undefined ? [] : ringShades(item, ringPermille, cellPx),
        bouncing: bounceAge !== undefined,
        translate: `0 ${(-liftSteps * cellPx) / RING_STEPS_PER_CELL}px`,
        outOfStamina,
      };
    });
  });
  protected readonly rarityBorder = RARITY_BORDER;
  protected readonly gap = 2;
}
