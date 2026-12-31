import { restLook, type RestLook } from '../rarity-rest';
import type { ClassPool, InstanceId, ItemCode, Rarity } from '../../api/contract';
import { GRID_COLUMNS, GRID_ROWS } from '../../api/contract-limits';
import type { Backpack, RecipeLink } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { buildGridLayout, cellKey, type LayoutItem } from '../../grid-geometry/placement';
import { placeShape, type GridPoint, type Rotation, type Tag } from '../../grid-geometry/polyomino';
import { solveStars, type StarCell, type StarCellState } from '../../grid-geometry/star-solver';
import { boardBags, boardItems } from '../board';
import {
  CELL_PX,
  pocketPatchMask,
  pocketPatchPosition,
  pocketPatchSrc,
  spriteBox,
  type PocketPatchSrc,
  type SpriteBox,
} from '../piece-style';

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

export interface PocketCell extends PieceCell {
  readonly patch: string;
}
export interface BagView {
  readonly id: InstanceId;
  readonly code: ItemCode;
  readonly name: string;
  readonly cells: readonly PocketCell[];
  readonly sprite: SpriteBox;
  readonly classPool: ClassPool;
  readonly pocket: PocketPatchSrc;
}

export interface StarCount {
  readonly active: number;
  readonly total: number;
}

export interface ItemView {
  readonly id: InstanceId;
  readonly code: ItemCode;
  readonly name: string;
  readonly rarity: Rarity;
  readonly rotation: Rotation;
  readonly anchor: GridPoint;
  readonly cells: readonly PieceCell[];
  readonly box: Box;
  readonly sprite: SpriteBox;
  readonly rest: RestLook | undefined;
  readonly stars: StarCount;
}

export type StarRole = 'outgoing' | 'incoming';
export type StarVisualState = 'lit' | 'idle' | 'deduped';

export interface StarView extends GridPoint {
  readonly key: string;
  readonly role: StarRole;
  readonly state: StarVisualState;
  readonly lit: boolean;
}

export interface LinkView {
  readonly key: string;
  readonly recipeCode: RecipeLink['recipeCode'];
  readonly primary: InstanceId;
  readonly secondary: InstanceId;
  readonly from: GridPoint;
  readonly to: GridPoint;
  readonly color: RecipeLink['color'];
  readonly locked: boolean;
}

export interface StarPreview {
  readonly held: LayoutItem;
  readonly displaced?: InstanceId;
}

export type StarFocus =
  | { readonly kind: 'HOVER'; readonly itemId: InstanceId }
  | {
      readonly kind: 'HOLDING';
      readonly tags: readonly Tag[];
      readonly preview?: StarPreview;
    };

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
    edges: {
      top: missing(x, y - 1),
      right: missing(x + 1, y),
      bottom: missing(x, y + 1),
      left: missing(x - 1, y),
    },
  }));
}

export function boundingBox(cells: readonly GridPoint[]): Box {
  const xs = cells.map((cell) => cell.x);
  const ys = cells.map((cell) => cell.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x + 1, height: Math.max(...ys) - y + 1 };
}

function centre(box: Box): GridPoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function visualState(state: Exclude<StarCellState, { readonly kind: 'IGNORED' }>): StarVisualState {
  switch (state.kind) {
    case 'LIT':
      return 'lit';
    case 'IDLE':
      return 'idle';
    case 'DEDUPED':
      return 'deduped';
  }
}

function toStarView(cell: StarCell, role: StarRole, state: StarVisualState): StarView {
  return {
    key: `${cell.source}@${cellKey(cell.position)}`,
    ...cell.position,
    role,
    state,
    lit: state === 'lit',
  };
}

function focusedStars(
  cells: readonly StarCell[],
  items: readonly LayoutItem[],
  focus: StarFocus | undefined,
): StarView[] {
  if (focus === undefined) return [];
  if (focus.kind === 'HOVER') {
    return cells.flatMap((cell): StarView[] => {
      if (cell.state.kind === 'IGNORED') return [];
      if (cell.source === focus.itemId) {
        return [toStarView(cell, 'outgoing', visualState(cell.state))];
      }
      if (
        (cell.state.kind === 'LIT' || cell.state.kind === 'DEDUPED') &&
        cell.state.target === focus.itemId
      ) {
        return [toStarView(cell, 'incoming', visualState(cell.state))];
      }
      return [];
    });
  }
  const heldId = focus.preview?.held.id;
  const itemById = new Map(items.map((item) => [item.id, item]));
  const slotCursor = new Map<InstanceId, number>();
  const result: StarView[] = [];
  for (const cell of cells) {
    const slotIndex = slotCursor.get(cell.source) ?? 0;
    slotCursor.set(cell.source, slotIndex + 1);
    if (cell.state.kind === 'IGNORED') continue;
    if (heldId !== undefined && cell.source === heldId) {
      result.push(toStarView(cell, 'outgoing', visualState(cell.state)));
      continue;
    }
    const starSlot = itemById.get(cell.source)?.starSlots[slotIndex];
    if (starSlot === undefined || !starSlot.accepts.some((tag) => focus.tags.includes(tag))) {
      continue;
    }
    const hitsHeld =
      heldId !== undefined &&
      (cell.state.kind === 'LIT' || cell.state.kind === 'DEDUPED') &&
      cell.state.target === heldId;
    const state: StarVisualState = hitsHeld
      ? cell.state.kind === 'LIT'
        ? 'lit'
        : 'deduped'
      : 'idle';
    result.push(toStarView(cell, 'incoming', state));
  }
  return result;
}

export function backpackView(
  backpack: Backpack,
  catalog: GameCatalog,
  focus?: StarFocus,
  cellPx = CELL_PX,
): BackpackView {
  const bags = boardBags(backpack, catalog);
  const placed = boardItems(backpack, catalog);
  const layout = buildGridLayout({ bags, items: placed });
  const preview = focus?.kind === 'HOLDING' ? focus.preview : undefined;
  const starItems =
    preview === undefined
      ? placed
      : [...placed.filter((item) => item.id !== preview.displaced), preview.held];
  const starLayout = preview === undefined ? layout : buildGridLayout({ bags, items: starItems });
  const solution = solveStars(starLayout);
  const activeLinks = new Map<InstanceId, number>();
  for (const { source } of solution.links) {
    activeLinks.set(source, (activeLinks.get(source) ?? 0) + 1);
  }

  const items = placed.map((item, index): ItemView => {
    const cells = placeShape(item);
    const box = boundingBox(cells);
    const sprite = spriteBox({
      code: item.def.code,
      cells: item.cells,
      rotation: item.rotation,
      origin: box,
      cellPx,
    });
    return {
      id: item.id,
      code: item.def.code,
      name: item.def.name.vi,
      rarity: item.def.rarity,
      rotation: item.rotation,
      anchor: item.anchor,
      cells: withEdges(cells),
      box,
      sprite,
      rest: restLook(item.def.rarity, item.def.fx?.color, index, sprite),
      stars: { active: activeLinks.get(item.id) ?? 0, total: item.starSlots.length },
    };
  });
  const boxes = new Map(items.map((item) => [item.id, item.box]));
  const boxOf = (id: InstanceId): Box => {
    const box = boxes.get(id);
    if (box === undefined)
      throw new Error(`recipe link references ${id}, which is not in the backpack grid`);
    return box;
  };

  return {
    cells: Array.from({ length: GRID_ROWS * GRID_COLUMNS }, (_, index) => {
      const point = { x: index % GRID_COLUMNS, y: Math.floor(index / GRID_COLUMNS) };
      return { ...point, open: layout.openCells.has(cellKey(point)) };
    }),
    bags: bags.map((bag) => {
      const cells = placeShape(bag);
      return {
        id: bag.id,
        code: bag.def.code,
        name: bag.def.name.vi,
        cells: withEdges(cells).map((cell) => ({
          ...cell,
          patch: pocketPatchPosition(pocketPatchMask(cells, cell), cellPx),
        })),
        sprite: spriteBox({
          code: bag.def.code,
          cells: bag.cells,
          rotation: bag.rotation,
          origin: boundingBox(cells),
          cellPx,
        }),
        classPool: bag.def.classPool,
        pocket: pocketPatchSrc(bag.def.classPool),
      };
    }),
    items,
    stars: focusedStars(solution.cells, starItems, focus),
    links: backpack.recipeLinks.map((link) => ({
      key: `${link.primaryInstanceId}>${link.secondaryInstanceId}`,
      recipeCode: link.recipeCode,
      primary: link.primaryInstanceId,
      secondary: link.secondaryInstanceId,
      from: centre(boxOf(link.primaryInstanceId)),
      to: centre(boxOf(link.secondaryInstanceId)),
      color: link.color,
      locked: link.locked,
    })),
  };
}
