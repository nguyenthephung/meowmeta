import type { InstanceId, ItemCode, Rarity, Tag } from '../../api/contract';
import type { Backpack, RecipeLink } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { buildGridLayout, cellKey, type LayoutItem } from '../../grid-geometry/placement';
import { GRID_COLUMNS, GRID_ROWS, placeShape, type GridPoint } from '../../grid-geometry/polyomino';
import { solveStars } from '../../grid-geometry/star-solver';

export interface Edges {
  readonly top: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
  readonly left: boolean;
}

export interface PieceCell extends GridPoint {
  readonly edges: Edges;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface GridCellView extends GridPoint {
  readonly open: boolean;
}

export interface BagView {
  readonly id: InstanceId;
  readonly code: ItemCode;
  readonly cells: readonly PieceCell[];
}

export interface ItemView {
  readonly id: InstanceId;
  readonly code: ItemCode;
  readonly name: string;
  readonly rarity: Rarity;
  readonly primaryTag: Tag;
  readonly anchor: GridPoint;
  readonly cells: readonly PieceCell[];
  readonly box: Box;
}

export interface StarView extends GridPoint {
  readonly key: string;
  readonly lit: boolean;
}

export interface LinkView {
  readonly key: string;
  readonly from: GridPoint;
  readonly to: GridPoint;
  readonly color: RecipeLink['color'];
  readonly locked: boolean;
}

export interface BackpackView {
  readonly cells: readonly GridCellView[];
  readonly bags: readonly BagView[];
  readonly items: readonly ItemView[];
  readonly stars: readonly StarView[];
  readonly links: readonly LinkView[];
}

function withEdges(cells: readonly GridPoint[]): PieceCell[] {
  const own = new Set(cells.map(cellKey));
  const missing = (x: number, y: number) => !own.has(cellKey({ x, y }));
  return cells.map(({ x, y }) => ({
    x,
    y,
    edges: { top: missing(x, y - 1), right: missing(x + 1, y), bottom: missing(x, y + 1), left: missing(x - 1, y) },
  }));
}

function boundingBox(cells: readonly GridPoint[]): Box {
  const xs = cells.map((cell) => cell.x);
  const ys = cells.map((cell) => cell.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x + 1, height: Math.max(...ys) - y + 1 };
}

function centre(box: Box): GridPoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function missingFromCatalog(code: ItemCode): Error {
  return new Error(`RunState references ${code}, which GET /api/catalog does not list`);
}

/** Joins a RunState backpack with the catalog into what layers L1-L3 draw, in grid cell units. */
export function backpackView(backpack: Backpack, catalog: GameCatalog): BackpackView {
  const bagPlacements = backpack.bags.map((bag) => {
    const def = catalog.bags.get(bag.bagCode);
    if (def === undefined) throw missingFromCatalog(bag.bagCode);
    return { id: bag.bagInstanceId, code: bag.bagCode, cells: def.cells, rotation: bag.rotation, anchor: bag.anchor };
  });
  const placedItems = backpack.items.map((item) => {
    const def = catalog.items.get(item.itemCode);
    if (def === undefined) throw missingFromCatalog(item.itemCode);
    const layoutItem: LayoutItem = {
      id: item.itemInstanceId,
      cells: def.cells,
      rotation: item.rotation,
      anchor: item.anchor,
      tags: def.tags,
      starSlots: def.starSlots,
    };
    return { def, layoutItem };
  });

  const layout = buildGridLayout({ bags: bagPlacements, items: placedItems.map(({ layoutItem }) => layoutItem) });
  const items = placedItems.map(({ def, layoutItem }): ItemView => {
    const cells = placeShape(layoutItem);
    return {
      id: layoutItem.id,
      code: def.code,
      name: def.name.vi,
      rarity: def.rarity,
      primaryTag: def.tags[0],
      anchor: layoutItem.anchor,
      cells: withEdges(cells),
      box: boundingBox(cells),
    };
  });
  const boxes = new Map(items.map((item) => [item.id, item.box]));
  const boxOf = (id: InstanceId): Box => {
    const box = boxes.get(id);
    if (box === undefined) throw new Error(`recipe link references ${id}, which is not in the backpack grid`);
    return box;
  };

  return {
    cells: Array.from({ length: GRID_ROWS * GRID_COLUMNS }, (_, index) => {
      const point = { x: index % GRID_COLUMNS, y: Math.floor(index / GRID_COLUMNS) };
      return { ...point, open: layout.openCells.has(cellKey(point)) };
    }),
    bags: bagPlacements.map((bag) => ({ id: bag.id, code: bag.code, cells: withEdges(placeShape(bag)) })),
    items,
    stars: solveStars(layout).cells.flatMap(({ source, position, state }) =>
      state.kind === 'IGNORED'
        ? []
        : [{ key: `${source}@${cellKey(position)}`, ...position, lit: state.kind === 'LIT' }],
    ),
    links: backpack.recipeLinks.map((link) => ({
      key: `${link.primaryInstanceId}>${link.secondaryInstanceId}`,
      from: centre(boxOf(link.primaryInstanceId)),
      to: centre(boxOf(link.secondaryInstanceId)),
      color: link.color,
      locked: link.locked,
    })),
  };
}
