import type { InstanceId, ItemCode } from '../../api/contract';
import type { Backpack } from '../../api/run-state';
import type { RecipeDef } from '../../catalog/catalog-parser';
import type { GridPoint } from '../../grid-geometry/polyomino';
import { boundingBox, type Box } from '../backpack-grid/backpack-view';
import type { RecipeCode } from '../discovered-recipes';

export type CraftHintKind = 'discovered' | 'undiscovered';

export interface CraftPartners {
  readonly grid: ReadonlyMap<InstanceId, CraftHintKind>;
  readonly storage: ReadonlyMap<InstanceId, CraftHintKind>;
}

export interface ProjectedCraftLine {
  readonly key: string;
  readonly targetId: InstanceId;
  readonly from: GridPoint;
  readonly to: GridPoint;
  readonly kind: CraftHintKind;
}

export interface CraftTargetItem {
  readonly id: InstanceId;
  readonly cells: readonly GridPoint[];
  readonly box: Box;
}

function partnerKinds(
  heldCode: ItemCode,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): Map<ItemCode, CraftHintKind> {
  const kinds = new Map<ItemCode, CraftHintKind>();
  for (const recipe of recipes) {
    const partner =
      recipe.primary.code === heldCode
        ? recipe.secondary.code
        : recipe.secondary.code === heldCode
          ? recipe.primary.code
          : undefined;
    if (partner === undefined) continue;
    const kind: CraftHintKind = discovered.has(recipe.code) ? 'discovered' : 'undiscovered';
    if (kinds.get(partner) !== 'discovered') kinds.set(partner, kind);
  }
  return kinds;
}

export function craftPartners(
  heldCode: ItemCode,
  backpack: Pick<Backpack, 'items' | 'storage'>,
  recipes: readonly RecipeDef[],
  discovered: ReadonlySet<RecipeCode>,
): CraftPartners {
  const kinds = partnerKinds(heldCode, recipes, discovered);
  const grid = new Map<InstanceId, CraftHintKind>();
  for (const item of backpack.items) {
    const kind = kinds.get(item.itemCode);
    if (kind !== undefined) grid.set(item.itemInstanceId, kind);
  }
  const storage = new Map<InstanceId, CraftHintKind>();
  for (const entry of backpack.storage) {
    const kind = kinds.get(entry.itemCode);
    if (kind !== undefined) storage.set(entry.instanceId, kind);
  }
  return { grid, storage };
}

function isOrthogonallyAdjacent(a: readonly GridPoint[], b: readonly GridPoint[]): boolean {
  return a.some((p) => b.some((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1));
}

function boxCentre(box: Box): GridPoint {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function projectedCraftLines(
  ghostCells: readonly GridPoint[],
  items: readonly CraftTargetItem[],
  partners: ReadonlyMap<InstanceId, CraftHintKind>,
  displaced?: InstanceId,
): ProjectedCraftLine[] {
  if (ghostCells.length === 0 || partners.size === 0) return [];
  const from = boxCentre(boundingBox(ghostCells));
  const lines: ProjectedCraftLine[] = [];
  for (const item of items) {
    if (item.id === displaced) continue;
    const kind = partners.get(item.id);
    if (kind === undefined) continue;
    if (!isOrthogonallyAdjacent(ghostCells, item.cells)) continue;
    lines.push({
      key: `ghost>${item.id}`,
      targetId: item.id,
      from,
      to: boxCentre(item.box),
      kind,
    });
  }
  return lines;
}
