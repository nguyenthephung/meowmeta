import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { BattleOutcome, CombatStatsSummary } from '../../api/battle-replay';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { combatLogView } from './combat-log-view';
import { COMBAT_LOG_TEXT, COMMON_TEXT } from '../../i18n/strings.vi';

export const METRICS = [
  {
    key: 'damage',
    label: COMBAT_LOG_TEXT.damage,
    icon: 'assets/ui/icon-crossed-swords.webp',
    fill: 'bg-danger',
  },
  {
    key: 'block',
    label: COMBAT_LOG_TEXT.block,
    icon: 'assets/ui/status/BLOCK.webp',
    fill: 'bg-link-blue',
  },
  {
    key: 'heal',
    label: COMBAT_LOG_TEXT.heal,
    icon: 'assets/ui/status/REGEN.webp',
    fill: 'bg-stamina',
  },
] as const;
type ShareState = 'IDLE' | 'COPIED' | 'FAILED';
const SHARE_TEXT: Readonly<Record<Exclude<ShareState, 'IDLE'>, string>> = {
  COPIED: COMBAT_LOG_TEXT.copied,
  FAILED: COMBAT_LOG_TEXT.copyFailed,
};
export function replayLink(origin: string, battleId: string): string {
  return `${origin}/replays/${encodeURIComponent(battleId)}`;
}

@Component({
  selector: 'mm-combat-log',
  templateUrl: './combat-log.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CombatLog {
  protected readonly text = COMBAT_LOG_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly battleId = input.required<string>();
  readonly summary = input.required<CombatStatsSummary>();
  readonly catalog = input.required<GameCatalog>();
  readonly leftName = input.required<string>();
  readonly rightName = input.required<string>();
  readonly outcome = input.required<BattleOutcome>();
  readonly outcomeText = input.required<string>();
  readonly closed = output();
  private readonly document = inject(DOCUMENT);
  private readonly share = signal<ShareState>('IDLE');
  protected readonly link = computed(() =>
    replayLink(this.document.location.origin, this.battleId()),
  );
  protected readonly shareText = computed(() => {
    const state = this.share();
    return state === 'IDLE' ? undefined : SHARE_TEXT[state];
  });
  protected readonly metrics = METRICS;
  protected readonly view = computed(() => combatLogView(this.summary(), this.catalog()));
  protected readonly columns = computed(() => [
    { side: 'LEFT', name: this.leftName(), rows: this.view().left },
    { side: 'RIGHT', name: this.rightName(), rows: this.view().right },
  ]);

  protected async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link());
      this.share.set('COPIED');
    } catch {
      this.share.set('FAILED');
    }
  }
}
