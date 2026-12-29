import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GridSnapshot } from '../../api/battle-replay';
import type { InstanceId, Side } from '../../api/contract';
import type { GameCatalog } from '../../catalog/catalog-parser';
import type { ItemFx } from '../fx/battle-fx';
import { lungeTowardOpponentPx } from '../replay/fx-curves';
import {
  RING_STEPS_PER_CELL,
  arenaBackpackView,
  ringShades,
  type BattleCellPx,
} from './arena-backpack-view';
import { ARENA_TEXT } from '../../i18n/strings.vi';

const BOUNCE_LIFT_STEPS: readonly number[] = [4, 2];
const TOWARD_OPPONENT: Readonly<Record<Side, number>> = { LEFT: 1, RIGHT: -1 };

@Component({
  selector: 'mm-arena-backpack',
  templateUrl: './arena-backpack.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArenaBackpack {
  protected readonly text = ARENA_TEXT;
  protected readonly backpackLabel = computed(() =>
    this.side() === 'LEFT' ? ARENA_TEXT.ownBackpack : ARENA_TEXT.enemyBackpack,
  );
  readonly grid = input.required<GridSnapshot>();
  readonly catalog = input.required<GameCatalog>();
  readonly cellPx = input.required<BattleCellPx>();
  readonly side = input.required<Side>();
  readonly fx = input.required<ReadonlyMap<InstanceId, ItemFx>>();
  readonly tickProgress = input(0);
  readonly reducedMotion = input(false);
  protected readonly view = computed(() =>
    arenaBackpackView(this.grid(), this.catalog(), this.cellPx()),
  );
  protected readonly items = computed(() => {
    const cellPx = this.cellPx();
    const fx = this.fx();
    const progress = this.tickProgress();
    const still = this.reducedMotion();
    const toward = TOWARD_OPPONENT[this.side()];
    return this.view().items.map((item) => {
      const itemFx = fx.get(item.id);
      if (itemFx === undefined) throw new Error(`no battle effects for item ${item.id}`);
      const { ringPermille, bounceAge, flashAge, strike, outOfStamina } = itemFx;
      const liftSteps = bounceAge === undefined ? 0 : (BOUNCE_LIFT_STEPS[bounceAge] ?? 0);
      const lunge =
        strike?.delivery === 'MELEE' && !still
          ? toward * lungeTowardOpponentPx(strike.age + progress) + 0
          : 0;
      return {
        item,
        ringPermille,
        shades: ringPermille === undefined ? [] : ringShades(item, ringPermille, cellPx),
        bouncing: bounceAge !== undefined,
        strike: strike?.delivery,
        lunge,
        flashing: flashAge !== undefined,
        translate: `${lunge}px ${(-liftSteps * cellPx) / RING_STEPS_PER_CELL}px`,
        outOfStamina,
      };
    });
  });
  protected readonly gap = 2;
}
