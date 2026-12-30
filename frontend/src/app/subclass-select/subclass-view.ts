import { isItemCode, type SubclassCode } from '../api/contract';
import { STORAGE_CAPACITY } from '../api/contract-limits';
import type { RunState, SubclassOffer } from '../api/run-state';
import type { GameCatalog, ItemDef } from '../catalog/catalog-parser';
import { cellKey } from '../grid-geometry/placement';
import { placeShape } from '../grid-geometry/polyomino';
import { boardBags, boardLayout } from '../shop/board';
import type { RecipeCode } from '../shop/discovered-recipes';
import { spriteSrc, type SpriteSrc } from '../shop/piece-style';
import { tooltipView, type TooltipView } from '../shop/tooltip/tooltip-view';

const STARTER_BACKPACK = 'STARTER_BACKPACK';

export interface SubclassCard {
  readonly code: SubclassCode;
  readonly name: string;
  readonly sprite: SpriteSrc;
  readonly tooltip: TooltipView;
}

function relicDef(catalog: GameCatalog, code: SubclassCode): ItemDef {
  const relic = isItemCode(code) ? catalog.items.get(code) : undefined;
  if (relic === undefined) {
    throw new Error(`Subclass ${code} has no relic item in GET /api/catalog`);
  }
  return relic;
}

export function subclassName(catalog: GameCatalog, code: SubclassCode): string {
  return relicDef(catalog, code).name.vi;
}

export function subclassCards(
  offer: SubclassOffer,
  catalog: GameCatalog,
  discovered: ReadonlySet<RecipeCode>,
): SubclassCard[] {
  return offer.map((code) => {
    const relic = relicDef(catalog, code);
    return {
      code,
      name: relic.name.vi,
      sprite: spriteSrc(relic.code),
      tooltip: tooltipView(relic, catalog.recipes, discovered),
    };
  });
}

export function relicHasRoom(run: RunState, catalog: GameCatalog): boolean {
  const { occupants } = boardLayout(run.backpack, catalog);
  const scanned = boardBags(run.backpack, catalog).filter(
    ({ def }) => def.code === STARTER_BACKPACK || def.classPool === run.classCode,
  );
  const freeCell = scanned.some((bag) =>
    placeShape(bag).some((cell) => !occupants.has(cellKey(cell))),
  );
  return freeCell || run.backpack.storage.length < STORAGE_CAPACITY;
}
