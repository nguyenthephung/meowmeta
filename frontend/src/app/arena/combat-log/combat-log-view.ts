import type { CombatStatsSummary, ItemCombatStats } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side } from '../../api/contract';
import type { GameCatalog, ItemDef } from '../../catalog/catalog-parser';
import { spriteSrc, type SpriteSrc } from '../../shop/piece-style';

export interface CombatLogBar {
  readonly value: number;
  readonly percent: number;
}

export interface CombatLogRow {
  readonly side: Side;
  readonly instanceId: InstanceId;
  readonly itemCode: ItemCode;
  readonly name: string;
  readonly sprite: SpriteSrc;
  readonly damage: CombatLogBar;
  readonly block: CombatLogBar;
  readonly heal: CombatLogBar;
}

export interface CombatLogView {
  readonly left: readonly CombatLogRow[];
  readonly right: readonly CombatLogRow[];
}

export function itemDef(catalog: GameCatalog, code: ItemCode): ItemDef {
  const item = catalog.items.get(code);
  if (item === undefined) throw new Error(`item ${code} is not in GET /api/catalog`);
  return item;
}

export function itemName(catalog: GameCatalog, code: ItemCode): string {
  return itemDef(catalog, code).name.vi;
}

export function combatLogView(summary: CombatStatsSummary, catalog: GameCatalog): CombatLogView {
  const largest = Math.max(
    0,
    ...[...summary.left, ...summary.right].flatMap((stats) => [
      stats.damageDealt,
      stats.blockGained,
      stats.hpHealed,
    ]),
  );
  const bar = (value: number): CombatLogBar => ({
    value,
    percent: largest === 0 ? 0 : (value * 100) / largest,
  });
  const row =
    (side: Side) =>
    (stats: ItemCombatStats): CombatLogRow => ({
      side,
      instanceId: stats.itemInstanceId,
      itemCode: stats.itemCode,
      name: itemName(catalog, stats.itemCode),
      sprite: spriteSrc(stats.itemCode),
      damage: bar(stats.damageDealt),
      block: bar(stats.blockGained),
      heal: bar(stats.hpHealed),
    });
  return { left: summary.left.map(row('LEFT')), right: summary.right.map(row('RIGHT')) };
}
