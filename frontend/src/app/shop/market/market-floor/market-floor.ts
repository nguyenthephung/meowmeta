import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { ItemCode, Rarity, Tag } from '../../../api/contract';
import type { ShopSlotIndex } from '../../../api/run-command';
import type { ShopState } from '../../../api/run-state';
import type { CatalogPiece, GameCatalog } from '../../../catalog/catalog-parser';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';
import { pieceDef } from '../../board';
import { cardHoverTransform, cardTilt } from '../../interaction/feel';
import { PRIMARY_BUTTON } from '../../interaction/pointer-drag';
import { RARITY_CLOTH, spriteBox, type RarityClothSrc, type SpriteBox } from '../../piece-style';
import { ItemTooltip } from '../../tooltip/item-tooltip';
import { anchorOf, tooltipView, type TooltipAnchor } from '../../tooltip/tooltip-view';
import { MarketCage } from '../market-cage/market-cage';
import {
  AREA_FRAME,
  STALL_HEIGHT,
  STALL_TOP,
  areaOf,
  marketLayout,
  type MarketArea,
  type MarketCell,
  type MarketRect,
  type StallOffer,
} from '../market-layout';
import { RollTarp } from '../roll-tarp/roll-tarp';
export interface SlotGrab {
  readonly slotIndex: ShopSlotIndex;
  readonly event: PointerEvent;
}
export interface SlotReserve {
  readonly slotIndex: ShopSlotIndex;
  readonly reserved: boolean;
}
interface CardHover {
  readonly slotIndex: ShopSlotIndex;
  readonly anchor: TooltipAnchor;
  readonly tilt: number;
}
interface OfferView {
  readonly code: ItemCode;
  readonly name: string;
  readonly rarity: Rarity;
  readonly cloth: RarityClothSrc;
  readonly sprite: SpriteBox;
  readonly price: number;
  readonly listPrice: number | undefined;
}
interface SlotView {
  readonly slotIndex: ShopSlotIndex;
  readonly area: MarketArea;
  readonly left: number;
  readonly top: number;
  readonly reserved: boolean;
  readonly held: boolean;
  readonly lift: string | null;
  readonly meowing: boolean;
  readonly bobDelay: string | null;
  readonly offer: OfferView | undefined;
}
const CAT_NUDGE = 'translateY(2px)';
const CAT_BOB_PHASE_MS = 160;
function tagsOf(piece: CatalogPiece): readonly Tag[] {
  return piece.kind === 'ITEM' ? piece.tags : [];
}
function areaBefore(
  previous: readonly StallOffer[] | undefined,
  slotIndex: ShopSlotIndex,
): MarketArea {
  const before = previous?.find((offer) => offer.slotIndex === slotIndex);
  if (before === undefined) return 'MAT';
  return before.kind === 'OFFER' ? areaOf(before.tags) : before.area;
}
function within(rect: MarketRect, origin: MarketRect): MarketRect {
  return { ...rect, left: rect.left - origin.left, top: rect.top - origin.top };
}
function tiltOver(card: Element, event: PointerEvent): number {
  const { left, width } = card.getBoundingClientRect();
  return cardTilt(event.clientX, { left, width });
}
@Component({
  selector: 'mm-market-floor',
  imports: [ItemTooltip, MarketCage, NgTemplateOutlet, RollTarp],
  templateUrl: './market-floor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarketFloor {
  readonly shop = input.required<ShopState>();
  readonly catalog = input.required<GameCatalog>();
  readonly round = input.required<number>();
  readonly sweeps = input.required<number>();
  readonly heldSlot = input<ShopSlotIndex>();
  readonly holding = input(false);
  readonly grab = output<SlotGrab>();
  readonly reserve = output<SlotReserve>();
  readonly browse = output<ShopSlotIndex>();
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly hover = signal<CardHover | undefined>(undefined);
  private readonly lifted = computed(() => {
    const hover = this.hover();
    return this.reduced() || this.holding() ? undefined : hover;
  });
  private readonly stallOffers = linkedSignal<ShopState, readonly StallOffer[]>({
    source: this.shop,
    computation: (shop, previous) =>
      shop.slots.map(({ slotIndex, offer }): StallOffer => {
        if (offer === undefined) {
          return { kind: 'SOLD', slotIndex, area: areaBefore(previous?.value, slotIndex) };
        }
        const piece = pieceDef(this.catalog(), offer.itemCode);
        return { kind: 'OFFER', slotIndex, tags: tagsOf(piece), cells: piece.cells };
      }),
  });
  private readonly layout = computed(() => marketLayout(this.stallOffers(), this.round()));
  protected readonly stall = computed(() => {
    const { mat, cage } = this.layout();
    return {
      left: mat.left,
      top: STALL_TOP,
      width: cage.left + cage.width - mat.left,
      height: STALL_HEIGHT,
    };
  });
  protected readonly mat = computed(() => within(this.layout().mat, this.stall()));
  protected readonly cage = computed(() => within(this.layout().cage, this.stall()));
  protected readonly tarp = computed(() => ({ ...this.stall(), top: 0 }));
  protected readonly matSlots = computed(() => this.slotsIn('MAT'));
  protected readonly cageSlots = computed(() => this.slotsIn('CAGE'));
  protected readonly cageDoorOpen = computed(() => {
    const held = this.heldSlot();
    return this.layout().cells.some(({ slotIndex, area }) => area === 'CAGE' && slotIndex === held);
  });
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
  protected onPointerDown(slot: SlotView, event: PointerEvent): void {
    if (slot.offer !== undefined && event.button === PRIMARY_BUTTON) {
      this.grab.emit({ slotIndex: slot.slotIndex, event });
    }
  }
  protected onHover(slot: SlotView, card: Element, event: PointerEvent): void {
    this.hover.set({
      slotIndex: slot.slotIndex,
      anchor: anchorOf(card),
      tilt: tiltOver(card, event),
    });
    if (slot.offer !== undefined && !this.holding()) this.browse.emit(slot.slotIndex);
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
  private slotsIn(area: MarketArea): SlotView[] {
    const rect = this.layout()[area === 'MAT' ? 'mat' : 'cage'];
    return this.layout()
      .cells.filter((cell) => cell.area === area)
      .map((cell) => this.slotView(cell, rect));
  }
  private slotView(cell: MarketCell, area: MarketRect): SlotView {
    const slot = this.shop().slots.find(({ slotIndex }) => slotIndex === cell.slotIndex);
    if (slot === undefined)
      throw new Error(`the stall lays out slot ${cell.slotIndex}, which the Shop lacks`);
    const liftedSlot = this.lifted();
    const lifted = liftedSlot?.slotIndex === cell.slotIndex ? liftedSlot : undefined;
    const caged = cell.area === 'CAGE';
    const hovered = this.hover()?.slotIndex === cell.slotIndex && !this.holding();
    return {
      slotIndex: cell.slotIndex,
      area: cell.area,
      left: cell.left - area.left - AREA_FRAME,
      top: cell.top - area.top - AREA_FRAME,
      reserved: slot.reserved,
      held: cell.slotIndex === this.heldSlot(),
      lift: lifted === undefined ? null : caged ? CAT_NUDGE : cardHoverTransform(lifted.tilt),
      meowing: caged && hovered && slot.offer !== undefined,
      bobDelay: caged ? `${-cell.slotIndex * CAT_BOB_PHASE_MS}ms` : null,
      offer:
        cell.kind === 'SOLD' || slot.offer === undefined
          ? undefined
          : this.offerView(slot.offer, cell.cellPx),
    };
  }
  private offerView(
    offer: NonNullable<ShopState['slots'][number]['offer']>,
    cellPx: number,
  ): OfferView {
    const piece = pieceDef(this.catalog(), offer.itemCode);
    return {
      code: offer.itemCode,
      name: piece.name.vi,
      rarity: offer.rarity,
      cloth: RARITY_CLOTH[offer.rarity],
      sprite: spriteBox({
        code: offer.itemCode,
        cells: piece.cells,
        rotation: 0,
        origin: { x: 0, y: 0 },
        cellPx,
      }),
      price: offer.price,
      listPrice: offer.onSale ? piece.price : undefined,
    };
  }
}
