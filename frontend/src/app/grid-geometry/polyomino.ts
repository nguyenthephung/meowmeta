import type { GridPoint, Rotation, Schemas, Tag } from '../api/contract';
import { GRID_COLUMNS, GRID_ROWS } from '../api/contract-limits';

export type { GridPoint, Rotation, Tag };

export type Offset = Readonly<Schemas['Cell']>;
export type Shape = readonly [Offset, ...Offset[]];
export type StarSlot = Readonly<Omit<Schemas['StarSlot'], 'accepts'>> & { readonly accepts: readonly Tag[] };

export interface Placement {
  readonly cells: Shape;
  readonly rotation: Rotation;
  readonly anchor: GridPoint;
}

const QUARTER_TURNS: Readonly<Record<Rotation, number>> = { 0: 0, 90: 1, 180: 2, 270: 3 };
const NEXT_CLOCKWISE: Readonly<Record<Rotation, Rotation>> = { 0: 90, 90: 180, 180: 270, 270: 0 };

export function clockwise(rotation: Rotation): Rotation {
  return NEXT_CLOCKWISE[rotation];
}

export function isOnGrid({ x, y }: GridPoint): boolean {
  return x >= 0 && x < GRID_COLUMNS && y >= 0 && y < GRID_ROWS;
}

function byRowThenColumn(a: Offset, b: Offset): number {
  return a.dy - b.dy || a.dx - b.dx;
}

function turn(offset: Offset, rotation: Rotation): Offset {
  let { dx, dy } = offset;
  for (let quarter = 0; quarter < QUARTER_TURNS[rotation]; quarter++) {
    [dx, dy] = [-dy, dx];
  }
  return { dx, dy };
}

function mapShape(cells: Shape, map: (cell: Offset) => Offset): Shape {
  const [first, ...rest] = cells;
  return [map(first), ...rest.map(map)];
}

function minCorner(cells: Shape): Offset {
  return {
    dx: Math.min(...cells.map((cell) => cell.dx)),
    dy: Math.min(...cells.map((cell) => cell.dy)),
  };
}

function turnAndShift(cells: Shape, rotation: Rotation): (cell: Offset) => Offset {
  const shift = minCorner(mapShape(cells, (cell) => turn(cell, rotation)));
  return (cell) => {
    const turned = turn(cell, rotation);
    return { dx: turned.dx - shift.dx, dy: turned.dy - shift.dy };
  };
}

export function anchorOf(cells: Shape): Offset {
  return cells.reduce((best, cell) => (byRowThenColumn(cell, best) < 0 ? cell : best));
}

/** D3: each clockwise quarter turn maps (dx, dy) to (-dy, dx); the result is shifted back to min dx = min dy = 0. */
export function rotateShape(cells: Shape, rotation: Rotation): Shape {
  const rotated = mapShape(cells, turnAndShift(cells, rotation));
  const anchor = anchorOf(rotated);
  return [anchor, ...rotated.filter((cell) => cell !== anchor).sort(byRowThenColumn)];
}

/** Maps a cell attached to the unrotated shape, such as a star slot, through the same turn and shift as the shape. */
export function carryAttached(cells: Shape, attached: Offset, rotation: Rotation): Offset {
  return turnAndShift(cells, rotation)(attached);
}

function gridOffset({ cells, rotation, anchor }: Placement): GridPoint {
  const rotatedAnchor = anchorOf(rotateShape(cells, rotation));
  return { x: anchor.x - rotatedAnchor.dx, y: anchor.y - rotatedAnchor.dy };
}

/** Grid cells of a shape whose rotated anchor cell lands on `anchor`; cells may fall off the grid. */
export function placeShape(placement: Placement): GridPoint[] {
  const offset = gridOffset(placement);
  return rotateShape(placement.cells, placement.rotation).map(({ dx, dy }) => ({
    x: offset.x + dx,
    y: offset.y + dy,
  }));
}

export function placeAttached(placement: Placement, attached: Offset): GridPoint {
  const offset = gridOffset(placement);
  const carried = carryAttached(placement.cells, attached, placement.rotation);
  return { x: offset.x + carried.dx, y: offset.y + carried.dy };
}
