import type { BattleReplay } from '../../../api/battle-replay';
import type { Brand, InstanceId } from '../../../api/contract';
import type { Backpack, RecipeLink } from '../../../api/run-state';
import type { GameCatalog } from '../../../catalog/catalog-parser';
import type { GridPoint } from '../../../grid-geometry/polyomino';
import { backpackView, type ItemView } from '../../backpack-grid/backpack-view';
import type { RecipeCode } from '../../discovered-recipes';
import { CELL_PX, type SpriteBox } from '../../piece-style';
import type { ScreenPoint } from '../coin-flight/coin-flight';
import { unsignedZero } from '../../../motion/unsigned-zero';
type CraftResult = BattleReplay['crafted'][number];
interface Phase {
  readonly startMs: number;
  readonly durationMs: number;
}
interface FlashPhase extends Phase {
  readonly offAtMs: number;
  readonly onAtMs: number;
}
export interface EvolutionTimeline {
  readonly slide: Phase;
  readonly flash: FlashPhase;
  readonly spin: Phase;
  readonly colour: Phase;
}
export const EVOLUTION = {
  FIRST_CRAFT: {
    slide: { startMs: 0, durationMs: 231 },
    flash: { startMs: 231, durationMs: 166, offAtMs: 287, onAtMs: 342 },
    spin: { startMs: 397, durationMs: 278 },
    colour: { startMs: 675, durationMs: 55 },
    banner: { startMs: 730, durationMs: 370 },
  },
  KNOWN_CRAFT: {
    slide: { startMs: 0, durationMs: 222 },
    flash: { startMs: 222, durationMs: 159, offAtMs: 275, onAtMs: 328 },
    spin: { startMs: 381, durationMs: 266 },
    colour: { startMs: 647, durationMs: 53 },
  },
} as const satisfies {
  readonly FIRST_CRAFT: EvolutionTimeline & { readonly banner: Phase };
  readonly KNOWN_CRAFT: EvolutionTimeline;
};
const endOf = ({ startMs, durationMs }: Phase) => startMs + durationMs;
export function evolutionTimeline(
  evolutions: readonly Pick<Evolution, 'recipeCode'>[],
  firstCrafts: readonly RecipeCode[],
): EvolutionTimeline {
  return evolutions.some(({ recipeCode }) => firstCrafts.includes(recipeCode))
    ? EVOLUTION.FIRST_CRAFT
    : EVOLUTION.KNOWN_CRAFT;
}
export function evolutionTotalMs(firstTime: boolean): number {
  return endOf(firstTime ? EVOLUTION.FIRST_CRAFT.banner : EVOLUTION.KNOWN_CRAFT.colour);
}
export const EVOLUTION_WHITE = '#ffffff';
export const SILHOUETTE = 'brightness(0)';
const STEP = 'steps(1, end)';
const SLIDE_STEPS = 8;
const SPIN_STEPS = 12;
const SPIN_PEAK_SCALE = 1.15;
const SPIN_PERSPECTIVE = 'perspective(600px)';
export function evolutionFlashKeyframes({
  startMs,
  durationMs,
  offAtMs,
  onAtMs,
}: FlashPhase): Keyframe[] {
  return [
    { offset: 0, opacity: 1, easing: STEP },
    { offset: (offAtMs - startMs) / durationMs, opacity: 0, easing: STEP },
    { offset: (onAtMs - startMs) / durationMs, opacity: 1, easing: STEP },
    { offset: 1, opacity: 1 },
  ];
}
const fourDecimals = (value: number) => Math.round(value * 10_000) / 10_000;
export function evolutionSlideKeyframes(slide: ScreenPoint): Keyframe[] {
  return Array.from({ length: SLIDE_STEPS + 1 }, (_, step) => {
    const x = unsignedZero(Math.round((slide.x * step) / SLIDE_STEPS));
    const y = unsignedZero(Math.round((slide.y * step) / SLIDE_STEPS));
    return {
      offset: step / SLIDE_STEPS,
      transform: `translate(${x}px, ${y}px)`,
      ...(step < SLIDE_STEPS ? { easing: STEP } : {}),
    };
  });
}
function spinScale(t: number): number {
  return t <= 0.5
    ? fourDecimals(SPIN_PEAK_SCALE * (t / 0.5))
    : fourDecimals(SPIN_PEAK_SCALE - (SPIN_PEAK_SCALE - 1) * ((t - 0.5) / 0.5));
}
export function evolutionSpinKeyframes(): Keyframe[] {
  return Array.from({ length: SPIN_STEPS + 1 }, (_, step) => ({
    offset: step / SPIN_STEPS,
    transform: `${SPIN_PERSPECTIVE} rotateY(${(360 * step) / SPIN_STEPS}deg) scale(${spinScale(step / SPIN_STEPS)})`,
    ...(step < SPIN_STEPS ? { easing: STEP } : {}),
  }));
}
export function evolutionColourKeyframes(): Keyframe[] {
  return [
    { offset: 0, filter: SILHOUETTE, easing: STEP },
    { offset: 0.5, filter: 'brightness(0.5)', easing: STEP },
    { offset: 1, filter: 'none' },
  ];
}
export type GridPixelPoint = Brand<{ readonly x: number; readonly y: number }, 'GridPixelPoint'>;
export interface GridPixelRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export interface EvolutionGhost {
  readonly sprite: SpriteBox;
  readonly centre: GridPixelPoint;
}
export type EvolutionTarget =
  | {
      readonly kind: 'GRID';
      readonly anchor: GridPoint;
      readonly centre: GridPixelPoint;
      readonly cell: GridPixelRect;
      readonly sprite: SpriteBox;
    }
  | { readonly kind: 'STORAGE'; readonly instanceId: InstanceId };
export interface Evolution {
  readonly recipeCode: RecipeCode;
  readonly ghosts: readonly EvolutionGhost[];
  readonly target: EvolutionTarget;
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
function cellOf({ box }: ItemView): GridPixelRect {
  return {
    left: box.x * CELL_PX,
    top: box.y * CELL_PX,
    width: box.width * CELL_PX,
    height: box.height * CELL_PX,
  };
}
export function gridPixelOnScreen(gridOrigin: ScreenPoint, { x, y }: GridPixelPoint): ScreenPoint {
  return { x: gridOrigin.x + x, y: gridOrigin.y + y };
}
function itemOf(items: readonly ItemView[], id: InstanceId, what: string): ItemView {
  const item = items.find((candidate) => candidate.id === id);
  if (item === undefined) throw new Error(`${what} ${id} is not in the backpack`);
  return item;
}
export function craftEvolutions(
  before: Backpack,
  after: Backpack,
  crafted: readonly CraftResult[],
  catalog: GameCatalog,
): Evolution[] {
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
    const recipeCode = result.recipeCode;
    if (result.placedIn === 'STORAGE') {
      return {
        recipeCode,
        ghosts,
        target: { kind: 'STORAGE', instanceId: result.resultInstanceId },
      };
    }
    const made = itemOf(afterItems, result.resultInstanceId, 'crafted result');
    return {
      recipeCode,
      ghosts,
      target: {
        kind: 'GRID',
        anchor: made.anchor,
        centre: centreOf(made),
        cell: cellOf(made),
        sprite: made.sprite,
      },
    };
  });
}
