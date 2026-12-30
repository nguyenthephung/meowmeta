import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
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
import { restLook, type RestLook } from '../../rarity-rest';
import { SpriteLeaf } from '../../sprite-leaf/sprite-leaf';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';
import { pieceDef } from '../../board';
import type { RecipeCode } from '../../discovered-recipes';
import {
  cardHoverTransform,
  cardTilt,
  rareCardTilt,
  rareCardTransform,
  type CardTilt3d,
} from '../../interaction/feel';
import { PRIMARY_BUTTON } from '../../interaction/pointer-drag';
import {
  RARITY_CLOTH,
  footprintMap,
  priceTagSymbol,
  spriteBox,
  type FootprintMap,
  type RarityClothSrc,
  type PriceTagSymbol,
  type SpriteBox,
} from '../../piece-style';
import { ItemTooltip } from '../../tooltip/item-tooltip';
import { anchorOf, tooltipView, type TooltipAnchor } from '../../tooltip/tooltip-view';
import {
  LID_OPEN_DELAY_MS,
  LID_OPEN_MS,
  crateLids,
  keptLids,
  type CrateLid,
  type CrateLidSrc,
  type CrateRarity,
  type CrateReveal,
} from '../crate-lid';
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
import { MARKET_TEXT } from '../../../i18n/strings.vi';
import { Sfx } from '../../../audio/sfx';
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
  readonly tilt3d: CardTilt3d;
}
interface LidPlay {
  readonly sweep: number;
  readonly reveal: CrateReveal;
  readonly lids: readonly CrateLid[];
}
interface LidView {
  readonly rarity: CrateRarity;
  readonly src: CrateLidSrc;
  readonly glint: string;
  readonly delayMs: number;
  readonly durationMs: number;
}
type StallRest = 'HALO' | 'SPARKS';
const STALL_REST: Readonly<Partial<Record<Rarity, StallRest>>> = {
  LEGENDARY: 'HALO',
  GODLY: 'SPARKS',
};
interface OfferView {
  readonly code: ItemCode;
  readonly name: string;
  readonly rarity: Rarity;
  readonly cloth: RarityClothSrc;
  readonly symbol: PriceTagSymbol;
  readonly footprint: FootprintMap;
  readonly sprite: SpriteBox;
  readonly rest: RestLook | undefined;
  readonly stallRest: StallRest | null;
  readonly halo: string;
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
  readonly tilts3d: boolean;
  readonly lift: string | null;
  readonly lid: LidView | undefined;
  readonly meowing: boolean;
  readonly bobDelay: string | null;
  readonly offer: OfferView | undefined;
}
const CAT_NUDGE = 'translateY(2px)';
const TILTING_RARITIES: ReadonlySet<Rarity> = new Set(['EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE']);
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
function hoverOver(card: Element, event: PointerEvent): Pick<CardHover, 'tilt' | 'tilt3d'> {
  const rect = card.getBoundingClientRect();
  return {
    tilt: cardTilt(event.clientX, rect),
    tilt3d: rareCardTilt({ x: event.clientX, y: event.clientY }, rect),
  };
}
function sameHover(a: Pick<CardHover, 'tilt' | 'tilt3d'>, b: Pick<CardHover, 'tilt' | 'tilt3d'>) {
  return a.tilt === b.tilt && a.tilt3d.x === b.tilt3d.x && a.tilt3d.y === b.tilt3d.y;
}
const NO_LIDS: LidPlay = { sweep: 0, reveal: 'OPEN', lids: [] };
@Component({
  selector: 'mm-market-floor',
  imports: [ItemTooltip, MarketCage, NgTemplateOutlet, RollTarp, SpriteLeaf],
  templateUrl: './market-floor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarketFloor {
  protected readonly text = MARKET_TEXT;
  protected readonly cageArea: MarketArea = 'CAGE';
  readonly shop = input.required<ShopState>();
  readonly catalog = input.required<GameCatalog>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly round = input.required<number>();
  readonly sweeps = input.required<number>();
  readonly heldSlot = input<ShopSlotIndex>();
  readonly holding = input(false);
  readonly grab = output<SlotGrab>();
  readonly reserve = output<SlotReserve>();
  readonly browse = output<ShopSlotIndex>();
  readonly reveal = output();
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly sfx = inject(Sfx);
  private revealedSweep: number | undefined;
  private readonly lidSource = computed(() => ({ sweep: this.sweeps(), shop: this.shop() }));
  private readonly lidPlay = linkedSignal<{ sweep: number; shop: ShopState }, LidPlay>({
    source: this.lidSource,
    computation: ({ sweep, shop }, previous): LidPlay => {
      if (this.reduced()) return NO_LIDS;
      if (previous === undefined) return { sweep, reveal: 'OPEN', lids: crateLids(shop) };
      if (previous.source.sweep !== sweep) return { sweep, reveal: 'SWEEP', lids: crateLids(shop) };
      return { ...previous.value, lids: keptLids(previous.value.lids, shop) };
    },
  });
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
      view: tooltipView(pieceDef(catalog, offer.itemCode), catalog.recipes, this.discovered()),
      anchor: hover.anchor,
    };
  });
  constructor() {
    afterNextRender(() => {
      if (this.reduced() && crateLids(this.shop()).length > 0) this.reveal.emit();
    });
  }
  protected onPointerDown(slot: SlotView, event: PointerEvent): void {
    if (slot.offer !== undefined && event.button === PRIMARY_BUTTON) {
      this.dropLid(slot.slotIndex);
      this.grab.emit({ slotIndex: slot.slotIndex, event });
    }
  }
  protected onHover(slot: SlotView, card: Element, dock: Element, event: PointerEvent): void {
    this.hover.set({
      slotIndex: slot.slotIndex,
      anchor: anchorOf(card, dock),
      ...hoverOver(card, event),
    });
    if (slot.offer === undefined || this.holding()) return;
    if (slot.area === 'CAGE') this.sfx.cageMeow(slot.slotIndex);
    this.browse.emit(slot.slotIndex);
  }
  protected onTilt(slotIndex: ShopSlotIndex, card: Element, event: PointerEvent): void {
    const hover = this.hover();
    if (hover?.slotIndex !== slotIndex) return;
    const next = hoverOver(card, event);
    if (!sameHover(next, hover)) this.hover.set({ ...hover, ...next });
  }
  protected lidOpening(): void {
    const { sweep } = this.lidPlay();
    if (this.revealedSweep === sweep) return;
    this.revealedSweep = sweep;
    this.reveal.emit();
  }
  protected dropLid(slotIndex: ShopSlotIndex): void {
    const play = this.lidPlay();
    if (!play.lids.some((lid) => lid.slotIndex === slotIndex)) return;
    this.lidPlay.set({ ...play, lids: play.lids.filter((lid) => lid.slotIndex !== slotIndex) });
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
    const tilts3d = slot.offer !== undefined && TILTING_RARITIES.has(slot.offer.rarity);
    return {
      slotIndex: cell.slotIndex,
      area: cell.area,
      left: cell.left - area.left - AREA_FRAME,
      top: cell.top - area.top - AREA_FRAME,
      reserved: slot.reserved,
      held: cell.slotIndex === this.heldSlot(),
      tilts3d,
      lift: this.liftOf(lifted, caged, tilts3d),
      lid: cell.kind === 'SOLD' ? undefined : this.lidOf(cell.slotIndex),
      meowing: caged && hovered && slot.offer !== undefined,
      bobDelay: caged ? `${-cell.slotIndex * CAT_BOB_PHASE_MS}ms` : null,
      offer:
        cell.kind === 'SOLD' || slot.offer === undefined
          ? undefined
          : this.offerView(slot.offer, cell.cellPx, slot.slotIndex),
    };
  }
  private liftOf(lifted: CardHover | undefined, caged: boolean, tilts3d: boolean): string | null {
    if (lifted === undefined) return null;
    if (caged) return CAT_NUDGE;
    return tilts3d ? rareCardTransform(lifted.tilt3d) : cardHoverTransform(lifted.tilt);
  }
  private lidOf(slotIndex: ShopSlotIndex): LidView | undefined {
    const { reveal, lids } = this.lidPlay();
    const lid = lids.find((candidate) => candidate.slotIndex === slotIndex);
    if (lid === undefined || slotIndex === this.heldSlot()) return undefined;
    return {
      rarity: lid.rarity,
      src: lid.src,
      glint: `var(--color-rarity-${lid.rarity.toLowerCase()})`,
      delayMs: LID_OPEN_DELAY_MS[reveal],
      durationMs: LID_OPEN_MS,
    };
  }
  private offerView(
    offer: NonNullable<ShopState['slots'][number]['offer']>,
    cellPx: number,
    slotIndex: number,
  ): OfferView {
    const piece = pieceDef(this.catalog(), offer.itemCode);
    const sprite = spriteBox({
      code: offer.itemCode,
      cells: piece.cells,
      rotation: 0,
      origin: { x: 0, y: 0 },
      cellPx,
    });
    const fxColor = piece.kind === 'ITEM' ? piece.fx?.color : undefined;
    return {
      code: offer.itemCode,
      name: piece.name.vi,
      rarity: offer.rarity,
      cloth: RARITY_CLOTH[offer.rarity],
      symbol: priceTagSymbol(offer.rarity),
      footprint: footprintMap(piece.cells),
      sprite,
      rest: this.reduced() ? undefined : restLook(offer.rarity, fxColor, slotIndex, sprite),
      stallRest: this.reduced() ? null : (STALL_REST[offer.rarity] ?? null),
      halo: `var(--color-rarity-${offer.rarity.toLowerCase()})`,
      price: offer.price,
      listPrice: offer.onSale ? piece.price : undefined,
    };
  }
}
