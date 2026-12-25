import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ShopSlotIndex } from '../../api/run-command';
import type { ShopState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { describePiece } from '../piece-style';

export interface SlotGrab {
  readonly slotIndex: ShopSlotIndex;
  readonly event: PointerEvent;
}

@Component({
  selector: 'mm-shop-dock',
  templateUrl: './shop-dock.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopDock {
  readonly shop = input.required<ShopState>();
  readonly catalog = input.required<GameCatalog>();
  readonly heldSlot = input<number>();

  readonly grab = output<SlotGrab>();

  protected readonly slots = computed(() =>
    this.shop().slots.map(({ slotIndex, reserved, offer }) => ({
      slotIndex,
      reserved,
      held: slotIndex === this.heldSlot(),
      offer:
        offer === undefined
          ? undefined
          : { ...describePiece(this.catalog(), offer.itemCode), price: offer.price, onSale: offer.onSale },
    })),
  );

  protected onPointerDown(slotIndex: ShopSlotIndex, event: PointerEvent): void {
    if (event.button === PRIMARY_BUTTON) this.grab.emit({ slotIndex, event });
  }
}
