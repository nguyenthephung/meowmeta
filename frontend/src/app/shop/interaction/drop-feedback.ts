import type { GridPoint } from '../../grid-geometry/polyomino';
import type { DragEffect, DragState, HeldOrigin, SnapBackReason } from './drag-machine';

export type DropFeedback =
  | { readonly kind: 'LANDED'; readonly anchor: GridPoint }
  | { readonly kind: 'RETURNED'; readonly origin: HeldOrigin; readonly reason: SnapBackReason };

export function dropFeedback(
  held: DragState,
  effect: DragEffect | undefined,
): DropFeedback | undefined {
  if (held.kind !== 'HOLDING_ITEM' || effect === undefined) return undefined;
  switch (effect.kind) {
    case 'PLACED':
    case 'AUTO_SWAP':
      return held.hover.zone === 'GRID' ? { kind: 'LANDED', anchor: held.hover.anchor } : undefined;
    case 'SNAP_BACK':
      return { kind: 'RETURNED', origin: held.held.origin, reason: effect.reason };
    case 'SOLD':
    case 'STORED':
    case 'ROLLED_BACK':
    case 'REFUSED':
      return undefined;
  }
}
