import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { BattleOutcome, CombatStatsSummary } from '../../api/battle-replay';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { combatLogView } from './combat-log-view';

export const METRICS = [
  {
    key: 'damage',
    label: 'Sát thương',
    icon: 'assets/ui/icon-crossed-swords.png',
    fill: 'bg-danger',
  },
  { key: 'block', label: 'Block', icon: 'assets/ui/status/BLOCK.png', fill: 'bg-link-blue' },
  { key: 'heal', label: 'Hồi máu', icon: 'assets/ui/status/REGEN.png', fill: 'bg-stamina' },
] as const;

@Component({
  selector: 'mm-combat-log',
  templateUrl: './combat-log.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CombatLog {
  readonly summary = input.required<CombatStatsSummary>();
  readonly catalog = input.required<GameCatalog>();
  readonly leftName = input.required<string>();
  readonly rightName = input.required<string>();
  readonly outcome = input.required<BattleOutcome>();
  readonly outcomeText = input.required<string>();
  readonly closed = output();
  protected readonly metrics = METRICS;
  protected readonly view = computed(() => combatLogView(this.summary(), this.catalog()));
  protected readonly columns = computed(() => [
    { side: 'LEFT', name: this.leftName(), rows: this.view().left },
    { side: 'RIGHT', name: this.rightName(), rows: this.view().right },
  ]);
}
