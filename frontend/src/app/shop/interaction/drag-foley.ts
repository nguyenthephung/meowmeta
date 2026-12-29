import type { Material } from '../../api/contract';
import type { ShopFoleyAction } from '../../audio/foley';
import { isHolding, type DragState, type Transition } from './drag-machine';

export interface DragFoley {
  readonly material: Material;
  readonly action: ShopFoleyAction;
}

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
