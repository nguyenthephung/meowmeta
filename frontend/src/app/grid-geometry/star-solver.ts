import { TAGS, type InstanceId } from '../api/contract';
import { cellKey, type GridLayout, type LayoutItem } from './placement';
import { isOnGrid, placeAttached, type GridPoint, type StarSlot, type Tag } from './polyomino';

export type StarCellState =
  | { readonly kind: 'IGNORED'; readonly reason: 'OFF_GRID' | 'LOCKED' }
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'LIT'; readonly target: InstanceId }
  | { readonly kind: 'DEDUPED'; readonly target: InstanceId };

export interface StarCell {
  readonly source: InstanceId;
  readonly position: GridPoint;
  readonly state: StarCellState;
}

export interface StarLink {
  readonly source: InstanceId;
  readonly target: InstanceId;
  readonly matchedTags: readonly Tag[];
}

export interface StarSolution {
  readonly cells: readonly StarCell[];
  readonly links: readonly StarLink[];
}

function byAnchor(a: LayoutItem, b: LayoutItem): number {
  return a.anchor.y - b.anchor.y || a.anchor.x - b.anchor.x;
}

function byTagOrder(a: Tag, b: Tag): number {
  return TAGS.indexOf(a) - TAGS.indexOf(b);
}

function acceptedTags(star: StarSlot, target: LayoutItem): Tag[] {
  return star.accepts.filter((tag) => target.tags.includes(tag));
}

function starState(
  layout: GridLayout,
  star: StarSlot,
  position: GridPoint,
  seenTargets: Set<InstanceId>,
): StarCellState {
  if (!isOnGrid(position)) {
    return { kind: 'IGNORED', reason: 'OFF_GRID' };
  }
  const key = cellKey(position);
  if (!layout.openCells.has(key)) {
    return { kind: 'IGNORED', reason: 'LOCKED' };
  }
  const occupant = layout.occupants.get(key);
  if (occupant === undefined || acceptedTags(star, occupant).length === 0) {
    return { kind: 'IDLE' };
  }
  if (seenTargets.has(occupant.id)) {
    return { kind: 'DEDUPED', target: occupant.id };
  }
  seenTargets.add(occupant.id);
  return { kind: 'LIT', target: occupant.id };
}

function cellsFrom(layout: GridLayout, source: LayoutItem): StarCell[] {
  const seenTargets = new Set<InstanceId>();
  return source.starSlots.map((star) => {
    const position = placeAttached(source, star);
    return { source: source.id, position, state: starState(layout, star, position, seenTargets) };
  });
}

function linksFrom(layout: GridLayout, source: LayoutItem): StarLink[] {
  const matched = new Map<LayoutItem, Set<Tag>>();
  for (const star of source.starSlots) {
    const occupant = layout.occupants.get(cellKey(placeAttached(source, star)));
    if (occupant === undefined) continue;
    const tags = matched.get(occupant) ?? new Set<Tag>();
    acceptedTags(star, occupant).forEach((tag) => tags.add(tag));
    if (tags.size > 0) matched.set(occupant, tags);
  }
  return [...matched.entries()]
    .sort(([a], [b]) => byAnchor(a, b))
    .map(([target, tags]) => ({
      source: source.id,
      target: target.id,
      matchedTags: [...tags].sort(byTagOrder),
    }));
}

export function solveStars(layout: GridLayout): StarSolution {
  const sources = [...layout.items].sort(byAnchor);
  return {
    cells: sources.flatMap((source) => cellsFrom(layout, source)),
    links: sources.flatMap((source) => linksFrom(layout, source)),
  };
}
