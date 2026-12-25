import type { GridPoint, Offset } from '../../grid-geometry/polyomino';
import { CELL_PX } from '../piece-style';
import type { PointerTarget } from './drag-machine';

export const DROP_ZONE_ATTRIBUTE = 'data-drop-zone';

export interface ClientPoint {
  readonly x: number;
  readonly y: number;
}

export const PRIMARY_BUTTON = 0;

export function clientPoint(event: PointerEvent): ClientPoint {
  return { x: event.clientX, y: event.clientY };
}

/** The 48px grid cell under a client point, measured from the grid's padding box (inside its border). */
export function gridCellAt(grid: Element, point: ClientPoint): GridPoint {
  const rect = grid.getBoundingClientRect();
  return {
    x: Math.floor((point.x - rect.left - grid.clientLeft) / CELL_PX),
    y: Math.floor((point.y - rect.top - grid.clientTop) / CELL_PX),
  };
}

/** The drop zone under a client point; the floating layer L4 is `pointer-events: none`, so it never hides one. */
export function pointerTarget(document: Document, point: ClientPoint): PointerTarget {
  const zone = document.elementFromPoint(point.x, point.y)?.closest(`[${DROP_ZONE_ATTRIBUTE}]`);
  switch (zone?.getAttribute(DROP_ZONE_ATTRIBUTE)) {
    case 'GRID':
      return { zone: 'GRID', cell: gridCellAt(zone, point) };
    case 'STORAGE':
      return { zone: 'STORAGE' };
    case 'SELL':
      return { zone: 'SELL' };
    default:
      return { zone: 'NONE' };
  }
}

export function sameTarget(a: PointerTarget, b: PointerTarget): boolean {
  if (a.zone === 'GRID' && b.zone === 'GRID') return a.cell.x === b.cell.x && a.cell.y === b.cell.y;
  return a.zone === b.zone;
}

/** CSS translate of the floating piece so the centre of its gripped cell sits on the pointer. */
export function floatingTranslate(pointer: ClientPoint, grip: Offset): string {
  const x = pointer.x - grip.dx * CELL_PX - CELL_PX / 2;
  const y = pointer.y - grip.dy * CELL_PX - CELL_PX / 2;
  return `translate(${x}px, ${y}px)`;
}
