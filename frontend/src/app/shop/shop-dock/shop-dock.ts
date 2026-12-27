import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { ShopSlotIndex } from '../../api/run-command';
import { rollPrice, type ShopState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { cardHoverTransform, cardTilt } from '../interaction/feel';
import { PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { pieceDef } from '../board';
import { pieceThumbnail, RARITY_BADGE, RARITY_CARD, SHOP_SLOT_FRAME } from '../piece-style';
import { ItemTooltip } from '../tooltip/item-tooltip';
import { anchorOf, tooltipView, type TooltipAnchor } from '../tooltip/tooltip-view';

export interface SlotGrab {
  readonly slotIndex: ShopSlotIndex;
  readonly event: PointerEvent;
}

interface CardHover {
  readonly slotIndex: ShopSlotIndex;
  readonly anchor: TooltipAnchor;
  readonly tilt: number;
}

function tiltOver(card: Element, event: PointerEvent): number {
  const { left, width } = card.getBoundingClientRect();
  return cardTilt(event.clientX, { left, width });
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

  private readonly reduced = inject(REDUCED_MOTION);
  private readonly hover = signal<CardHover | undefined>(undefined);
  private readonly lifted = computed(() => {
    const hover = this.hover();
    return this.reduced() || this.holding() ? undefined : hover;
  });

  protected readonly slots = computed(() =>
    this.shop().slots.map(({ slotIndex, reserved, offer }) => ({
      slotIndex,
      reserved,
      held: slotIndex === this.heldSlot(),
      lift: offer === undefined ? null : this.liftOf(slotIndex),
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
  protected readonly rollPrice = computed(() => rollPrice(this.shop()));
  protected readonly canRoll = computed(() => this.gold() >= this.rollPrice());

  protected onPointerDown(slotIndex: ShopSlotIndex, event: PointerEvent): void {
    if (event.button === PRIMARY_BUTTON) this.grab.emit({ slotIndex, event });
  }

  protected onHover(slotIndex: ShopSlotIndex, card: Element, event: PointerEvent): void {
    this.hover.set({ slotIndex, anchor: anchorOf(card), tilt: tiltOver(card, event) });
  }

  protected onTilt(slotIndex: ShopSlotIndex, card: Element, event: PointerEvent): void {
    const hover = this.hover();
    if (hover?.slotIndex !== slotIndex) return;
    const tilt = tiltOver(card, event);
    if (tilt !== hover.tilt) this.hover.set({ ...hover, tilt });
  }

  protected onLeave(): void {
    this.hover.set(undefined);
  }

  private liftOf(slotIndex: ShopSlotIndex): string | null {
    const lifted = this.lifted();
    return lifted?.slotIndex === slotIndex ? cardHoverTransform(lifted.tilt) : null;
  }
}
