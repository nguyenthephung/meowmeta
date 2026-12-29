import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GridSnapshot } from '../../api/battle-replay';
import type { InstanceId, Side } from '../../api/contract';
import type { GameCatalog } from '../../catalog/catalog-parser';
import type { ItemFx } from '../fx/battle-fx';
import { strikePose } from '../replay/fx-curves';
import {
  COOLDOWN_EDGE_PX,
  arenaBackpackView,
  ringShades,
  spritePose,
  type BattleCellPx,
} from './arena-backpack-view';
import { ARENA_TEXT } from '../../i18n/strings.vi';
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
  readonly reducedMotion = input(false);
  protected readonly view = computed(() =>
    arenaBackpackView(this.grid(), this.catalog(), this.cellPx()),
  );
  protected readonly edgePx = computed(() => COOLDOWN_EDGE_PX[this.cellPx()]);
  protected readonly items = computed(() => {
    const cellPx = this.cellPx();
    const fx = this.fx();
    const still = this.reducedMotion();
    const side = this.side();
    return this.view().items.map((item) => {
      const itemFx = fx.get(item.id);
      if (itemFx === undefined) throw new Error(`no battle effects for item ${item.id}`);
      const { ringPermille, frozen, strike, outOfStamina } = itemFx;
      const pose = strike === undefined || still ? 'none' : strikePose(strike.age, strike.delivery);
      const frame = { width: item.box.width * cellPx, height: item.box.height * cellPx };
      return {
        item,
        ringPermille,
        frozen,
        shades: ringPermille === undefined ? [] : ringShades(item, ringPermille, cellPx),
        strike: strike?.delivery,
        strikeAge: strike?.age,
        pose: spritePose(pose, side, frame, item.rotation),
        flashing: still && strike?.age === 0,
        outOfStamina,
      };
    });
  });
  protected readonly gap = 2;
}
