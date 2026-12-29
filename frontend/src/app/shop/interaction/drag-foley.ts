import type { Material } from '../../api/contract';
import type { ShopFoleyAction } from '../../audio/foley';
import type { DragState, Transition } from './drag-machine';

export interface DragFoley {
  readonly material: Material;
  readonly action: ShopFoleyAction;
}

function isHolding(
  state: DragState,
): state is Extract<DragState, { readonly kind: 'HOLDING_ITEM' | 'HOLDING_BAG' }> {
  return state.kind === 'HOLDING_ITEM' || state.kind === 'HOLDING_BAG';
}

/** The foley of one drag step: `before` is the state the step started from. */
export function dragFoley(before: DragState, { state, effect }: Transition): DragFoley | undefined {
  if (!isHolding(before)) {
    return isHolding(state)
      ? { material: state.held.piece.material, action: 'PICK_UP' }
      : undefined;
  }
  const { material } = before.held.piece;
  switch (effect?.kind) {
    case 'PLACED':
    case 'STORED':
    case 'AUTO_SWAP':
      return { material, action: 'PLACE' };
    case 'SNAP_BACK':
      return { material, action: 'MISPLACE' };
    case 'SOLD':
      return { material, action: 'SELL' };
    case 'ROLLED_BACK':
    case 'REFUSED':
    case undefined:
      return undefined;
  }
}
