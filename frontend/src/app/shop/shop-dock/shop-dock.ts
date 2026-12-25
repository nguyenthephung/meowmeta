import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ShopState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { describePiece } from '../piece-style';

@Component({
  selector: 'mm-shop-dock',
  templateUrl: './shop-dock.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopDock {
  readonly shop = input.required<ShopState>();
  readonly catalog = input.required<GameCatalog>();

  protected readonly slots = computed(() =>
    this.shop().slots.map(({ slotIndex, reserved, offer }) => ({
      slotIndex,
      reserved,
      offer:
        offer === undefined
          ? undefined
          : { ...describePiece(this.catalog(), offer.itemCode), price: offer.price, onSale: offer.onSale },
    })),
  );
}
