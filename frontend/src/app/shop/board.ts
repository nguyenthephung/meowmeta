import type { InstanceId, ItemCode } from '../api/contract';
import type { Backpack, RunState } from '../api/run-state';
import type { BagDef, CatalogPiece, GameCatalog, ItemDef } from '../catalog/catalog-parser';
import { buildGridLayout, type GridLayout, type LayoutItem } from '../grid-geometry/placement';
import type { GridPoint, Placement, Rotation } from '../grid-geometry/polyomino';

/** What a shop interaction reads: the run as currently shown and the catalog it references. */
export interface Board {
  readonly run: RunState;
  readonly catalog: GameCatalog;
}

export interface BoardBag extends Placement {
  readonly id: InstanceId;
  readonly def: BagDef;
}

export interface BoardItem extends LayoutItem {
  readonly def: ItemDef;
}

function missingFromCatalog(code: ItemCode): Error {
  return new Error(`RunState references ${code}, which GET /api/catalog does not list`);
}

export function pieceDef(catalog: GameCatalog, code: ItemCode): CatalogPiece {
  const piece = catalog.piece(code);
  if (piece === undefined) throw missingFromCatalog(code);
  return piece;
}

export function boardItem(def: ItemDef, id: InstanceId, anchor: GridPoint, rotation: Rotation): BoardItem {
  return { id, def, cells: def.cells, rotation, anchor, tags: def.tags, starSlots: def.starSlots };
}

export function boardBags(backpack: Backpack, catalog: GameCatalog): BoardBag[] {
  return backpack.bags.map(({ bagInstanceId, bagCode, anchor, rotation }) => {
    const def = catalog.bags.get(bagCode);
    if (def === undefined) throw missingFromCatalog(bagCode);
    return { id: bagInstanceId, def, cells: def.cells, rotation, anchor };
  });
}

export function boardItems(backpack: Backpack, catalog: GameCatalog): BoardItem[] {
  return backpack.items.map(({ itemInstanceId, itemCode, anchor, rotation }) => {
    const def = catalog.items.get(itemCode);
    if (def === undefined) throw missingFromCatalog(itemCode);
    return boardItem(def, itemInstanceId, anchor, rotation);
  });
}

export function boardLayout(backpack: Backpack, catalog: GameCatalog): GridLayout {
  return buildGridLayout({
    bags: boardBags(backpack, catalog),
    items: boardItems(backpack, catalog),
  });
}

/** The backpack without one owned instance, wherever it sits, and without the recipe lines that reference it. */
export function withoutInstance(backpack: Backpack, id: InstanceId): Backpack {
  return {
    bags: backpack.bags.filter((bag) => bag.bagInstanceId !== id),
    items: backpack.items.filter((item) => item.itemInstanceId !== id),
    storage: backpack.storage.filter((entry) => entry.instanceId !== id),
    recipeLinks: backpack.recipeLinks.filter(
      (link) => link.primaryInstanceId !== id && link.secondaryInstanceId !== id,
    ),
  };
}
