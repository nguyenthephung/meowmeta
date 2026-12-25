import { TAGS, type InstanceId } from '../api/contract';
import { cellKey, type GridLayout, type LayoutItem } from './placement';
import { isOnGrid, placeAttached, type GridPoint, type StarSlot, type Tag } from './polyomino';

export type StarCellState =
  | { readonly kind: 'IGNORED'; readonly reason: 'OFF_GRID' | 'LOCKED' }
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'LIT'; readonly target: InstanceId };

export interface StarCell {
  readonly source: InstanceId;
  readonly position: GridPoint;
  readonly state: StarCellState;
}

/** One link per (source, target) pair, so a large target touching several stars of one item counts once. */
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

function starState(layout: GridLayout, star: StarSlot, position: GridPoint): StarCellState {
  if (!isOnGrid(position)) {
    return { kind: 'IGNORED', reason: 'OFF_GRID' };
  }
  const key = cellKey(position);
  if (!layout.openCells.has(key)) {
    return { kind: 'IGNORED', reason: 'LOCKED' };
  }
  const occupant = layout.occupants.get(key);
  return occupant !== undefined && acceptedTags(star, occupant).length > 0
    ? { kind: 'LIT', target: occupant.id }
    : { kind: 'IDLE' };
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
    .map(([target, tags]) => ({ source: source.id, target: target.id, matchedTags: [...tags].sort(byTagOrder) }));
}

/** A1 tag-matched star cells of every placed item, carried through its rotation; off-grid and locked star cells stay dark (D3). */
export function solveStars(layout: GridLayout): StarSolution {
  const sources = [...layout.items].sort(byAnchor);
  return {
    cells: sources.flatMap((source) =>
      source.starSlots.map((star) => {
        const position = placeAttached(source, star);
        return { source: source.id, position, state: starState(layout, star, position) };
      }),
    ),
    links: sources.flatMap((source) => linksFrom(layout, source)),
  };
}
