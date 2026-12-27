import type { BattleReplay } from '../../../api/battle-replay';
import type { Brand, InstanceId } from '../../../api/contract';
import type { Backpack, RecipeLink } from '../../../api/run-state';
import type { GameCatalog } from '../../../catalog/catalog-parser';
import type { GridPoint } from '../../../grid-geometry/polyomino';
import { backpackView, type ItemView } from '../../backpack-grid/backpack-view';
import { CELL_PX, type SpriteBox } from '../../piece-style';
import type { ScreenPoint } from '../coin-flight/coin-flight';
type CraftResult = BattleReplay['crafted'][number];
export const WHITE_FILTER = 'brightness(0) invert(1)';
const STEP = 'steps(1, end)';
export const CRAFT_FLASH = {
  durationMs: 180,
  keyframes: [
    { offset: 0, filter: WHITE_FILTER, easing: STEP },
    { offset: 60 / 180, filter: 'none', easing: STEP },
    { offset: 120 / 180, filter: WHITE_FILTER, easing: STEP },
    { offset: 1, filter: WHITE_FILTER },
  ],
} as const;
export const CRAFT_SLIDE = { delayMs: CRAFT_FLASH.durationMs, durationMs: 250 } as const;
export const CRAFT_IMPACT = {
  delayMs: CRAFT_SLIDE.delayMs + CRAFT_SLIDE.durationMs,
  durationMs: 120,
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
} as const;
export const CRAFT_POP = {
  delayMs: CRAFT_IMPACT.delayMs,
  durationMs: 200,
  keyframes: [{ transform: 'scale(0)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }],
} as const;
export const CRAFT_TOTAL_MS = Math.max(
  CRAFT_SLIDE.delayMs + CRAFT_SLIDE.durationMs,
  CRAFT_IMPACT.delayMs + CRAFT_IMPACT.durationMs,
  CRAFT_POP.delayMs + CRAFT_POP.durationMs,
);
export type GridPixelPoint = Brand<{ readonly x: number; readonly y: number }, 'GridPixelPoint'>;
export interface CraftGhost {
  readonly sprite: SpriteBox;
  readonly centre: GridPixelPoint;
}
export type CraftTarget =
  | { readonly kind: 'GRID'; readonly anchor: GridPoint; readonly centre: GridPixelPoint }
  | { readonly kind: 'STORAGE'; readonly instanceId: InstanceId };
export interface CraftBurst {
  readonly ghosts: readonly CraftGhost[];
  readonly target: CraftTarget;
}
function isGridPixelPoint(point: {
  readonly x: number;
  readonly y: number;
}): point is GridPixelPoint {
  return Number.isInteger(point.x) && Number.isInteger(point.y);
}
function centreOf({ box }: ItemView): GridPixelPoint {
  const centre = { x: (box.x + box.width / 2) * CELL_PX, y: (box.y + box.height / 2) * CELL_PX };
  if (!isGridPixelPoint(centre))
    throw new RangeError(`not a whole grid pixel: ${centre.x},${centre.y}`);
  return centre;
}
export function gridPixelOnScreen(gridOrigin: ScreenPoint, { x, y }: GridPixelPoint): ScreenPoint {
  return { x: gridOrigin.x + x, y: gridOrigin.y + y };
}
function itemOf(items: readonly ItemView[], id: InstanceId, what: string): ItemView {
  const item = items.find((candidate) => candidate.id === id);
  if (item === undefined) throw new Error(`${what} ${id} is not in the backpack`);
  return item;
}
export function craftBursts(
  before: Backpack,
  after: Backpack,
  crafted: readonly CraftResult[],
  catalog: GameCatalog,
): CraftBurst[] {
  if (crafted.length === 0) return [];
  const beforeItems = backpackView(before, catalog).items;
  const afterItems = backpackView(after, catalog).items;
  const kept = new Set<InstanceId>([
    ...after.items.map(({ itemInstanceId }) => itemInstanceId),
    ...after.storage.map(({ instanceId }) => instanceId),
  ]);
  const spent = new Set<RecipeLink>();
  return crafted.map((result) => {
    const link = before.recipeLinks.find(
      (candidate) =>
        !spent.has(candidate) &&
        candidate.recipeCode === result.recipeCode &&
        !kept.has(candidate.primaryInstanceId) &&
        !kept.has(candidate.secondaryInstanceId),
    );
    if (link === undefined) {
      throw new Error(`no pre-battle recipe line consumed into ${result.resultInstanceId}`);
    }
    spent.add(link);
    const ghosts = [link.primaryInstanceId, link.secondaryInstanceId].map((id) => {
      const item = itemOf(beforeItems, id, 'ingredient');
      return { sprite: item.sprite, centre: centreOf(item) };
    });
    if (result.placedIn === 'STORAGE') {
      return { ghosts, target: { kind: 'STORAGE', instanceId: result.resultInstanceId } };
    }
    const made = itemOf(afterItems, result.resultInstanceId, 'crafted result');
    return { ghosts, target: { kind: 'GRID', anchor: made.anchor, centre: centreOf(made) } };
  });
}
