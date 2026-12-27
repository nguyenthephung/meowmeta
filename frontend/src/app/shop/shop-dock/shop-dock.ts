import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { ShopSlotIndex } from '../../api/run-command';
import type { ShopState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { pieceDef } from '../board';
import { pieceThumbnail, RARITY_BADGE, RARITY_CARD, SHOP_SLOT_FRAME } from '../piece-style';
import { ItemTooltip } from '../tooltip/item-tooltip';
import { anchorOf, tooltipView, type TooltipAnchor } from '../tooltip/tooltip-view';

export interface SlotGrab {
  readonly slotIndex: ShopSlotIndex;
  readonly event: PointerEvent;
}

export interface SlotReserve {
  readonly slotIndex: ShopSlotIndex;
  readonly reserved: boolean;
}

@Component({
  selector: 'mm-shop-dock',
  imports: [ItemTooltip],
  templateUrl: './shop-dock.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopDock {
  readonly shop = input.required<ShopState>();
  readonly catalog = input.required<GameCatalog>();
  readonly gold = input.required<number>();
  readonly heldSlot = input<ShopSlotIndex>();
  readonly holding = input(false);

  readonly grab = output<SlotGrab>();
  readonly reserve = output<SlotReserve>();
  readonly roll = output();

  protected readonly slots = computed(() =>
    this.shop().slots.map(({ slotIndex, reserved, offer }) => ({
      slotIndex,
      reserved,
      held: slotIndex === this.heldSlot(),
      offer:
        offer === undefined
          ? undefined
          : {
              ...pieceThumbnail(this.catalog(), offer.itemCode, SHOP_SLOT_FRAME),
              rarity: offer.rarity,
              badge: RARITY_BADGE[offer.rarity],
              card: RARITY_CARD[offer.rarity],
              price: offer.price,
              onSale: offer.onSale,
            },
    })),
  );
  private readonly hover = signal<{ slotIndex: ShopSlotIndex; anchor: TooltipAnchor } | undefined>(
    undefined,
  );
  protected readonly tooltip = computed(() => {
    const hover = this.hover();
    if (hover === undefined || this.holding()) return undefined;
    const offer = this.shop().slots.find((slot) => slot.slotIndex === hover.slotIndex)?.offer;
    if (offer === undefined) return undefined;
    const catalog = this.catalog();
    return {
      view: tooltipView(pieceDef(catalog, offer.itemCode), catalog.recipes),
      anchor: hover.anchor,
    };
  });
  protected readonly frame = SHOP_SLOT_FRAME;
  protected readonly canRoll = computed(() => this.gold() >= this.shop().rollCost);

  protected onPointerDown(slotIndex: ShopSlotIndex, event: PointerEvent): void {
    if (event.button === PRIMARY_BUTTON) this.grab.emit({ slotIndex, event });
  }

  protected onHover(slotIndex: ShopSlotIndex, card: Element): void {
    this.hover.set({ slotIndex, anchor: anchorOf(card) });
  }

  protected onLeave(): void {
    this.hover.set(undefined);
  }
}
