import type { BattleReplay } from '../../api/battle-replay';
import type { InstanceId, ItemCode } from '../../api/contract';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { spriteSrc, type SpriteSrc } from '../../shop/piece-style';
import { itemName } from '../combat-log/combat-log-view';

export type CraftResult = BattleReplay['crafted'][number];
export type PlacedIn = CraftResult['placedIn'];

export const PLACED_IN_TEXT: Readonly<Record<PlacedIn, string>> = {
  GRID: 'Balo',
  STORAGE: 'Storage Box',
};

export interface CraftLine {
  readonly instanceId: InstanceId;
  readonly itemCode: ItemCode;
  readonly name: string;
  readonly sprite: SpriteSrc;
  readonly placedIn: PlacedIn;
  readonly placedInText: string;
}

/** One line per `crafted` entry, in reply order, naming the result item from the catalog and where it went. */
export function craftLines(crafted: readonly CraftResult[], catalog: GameCatalog): CraftLine[] {
  return crafted.map((craft) => ({
    instanceId: craft.resultInstanceId,
    itemCode: craft.resultItemCode,
    name: itemName(catalog, craft.resultItemCode),
    sprite: spriteSrc(craft.resultItemCode),
    placedIn: craft.placedIn,
    placedInText: PLACED_IN_TEXT[craft.placedIn],
  }));
}
