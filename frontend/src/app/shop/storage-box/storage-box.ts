import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { restLook } from '../rarity-rest';
import { SpriteLeaf } from '../sprite-leaf/sprite-leaf';
import type { InstanceId } from '../../api/contract';
import { STORAGE_CAPACITY } from '../../api/contract-limits';
import type { StoredItem } from '../../api/run-state';
import type { GameCatalog, ItemDef } from '../../catalog/catalog-parser';
import type { StorageGhost } from '../interaction/drag-scene';
import { PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { craftPartners, type CraftHintKind } from '../market/craft-hint';
import { pieceDef } from '../board';
import type { RecipeCode } from '../discovered-recipes';
import {
  CELL_PX,
  LONE_POCKET_PATCH,
  pieceThumbnail,
  pocketPatchPosition,
  pocketPatchSrc,
  STORAGE_SLOT_FRAME,
} from '../piece-style';
import { ItemTooltip } from '../tooltip/item-tooltip';
import { anchorOf, tooltipView, type TooltipAnchor } from '../tooltip/tooltip-view';
import { STORAGE_TEXT } from '../../i18n/strings.vi';

export interface StoredGrab {
  readonly instanceId: InstanceId;
  readonly event: PointerEvent;
}

@Component({
  selector: 'mm-storage-box',
  imports: [ItemTooltip, SpriteLeaf],
  templateUrl: './storage-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorageBox {
  protected readonly text = STORAGE_TEXT;
  private readonly still = inject(REDUCED_MOTION);
  readonly storage = input.required<readonly StoredItem[]>();
  readonly catalog = input.required<GameCatalog>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly heldItem = input<ItemDef>();
  readonly holding = input(false);
  readonly ghost = input<StorageGhost>();
  readonly grab = output<StoredGrab>();

  private readonly hover = signal<{ id: InstanceId; anchor: TooltipAnchor } | undefined>(undefined);
  protected readonly tooltip = computed(() => {
    const hover = this.hover();
    if (hover === undefined || this.holding()) return undefined;
    const stored = this.storage().find((entry) => entry.instanceId === hover.id);
    if (stored === undefined) return undefined;
    const catalog = this.catalog();
    return {
      view: tooltipView(pieceDef(catalog, stored.itemCode), catalog.recipes, this.discovered()),
      anchor: hover.anchor,
    };
  });
  protected readonly capacity = STORAGE_CAPACITY;
  protected readonly frame = STORAGE_SLOT_FRAME;
  protected readonly pocketPatch = `url(${pocketPatchSrc('ALL')})`;
  protected readonly lonePatch = pocketPatchPosition(LONE_POCKET_PATCH, CELL_PX);
  protected readonly craftHints = computed((): ReadonlyMap<InstanceId, CraftHintKind> => {
    const held = this.heldItem();
    if (!this.holding() || held === undefined) return new Map();
    return craftPartners(
      held.code,
      { items: [], storage: this.storage() },
      this.catalog().recipes,
      this.discovered(),
    ).storage;
  });
  protected readonly entries = computed(() =>
    this.storage().map((stored, index) => {
      const thumbnail = pieceThumbnail(this.catalog(), stored.itemCode, STORAGE_SLOT_FRAME);
      const piece = pieceDef(this.catalog(), stored.itemCode);
      const fxColor = piece.kind === 'ITEM' ? piece.fx?.color : undefined;
      return {
        id: stored.instanceId,
        ...thumbnail,
        craftHint: this.craftHints().get(stored.instanceId),
        rest: this.still() ? undefined : restLook(piece.rarity, fxColor, index, thumbnail.sprite),
      };
    }),
  );
  protected readonly emptySlots = computed(() => {
    const filled = this.storage().length;
    const ghost = this.ghost();
    return Array.from({ length: STORAGE_CAPACITY - filled }, (_, index) => ({
      index,
      ghost: ghost?.kind === 'SLOT' && ghost.slot === filled + index ? ghost : undefined,
    }));
  });
  protected readonly full = computed(() => this.ghost()?.kind === 'FULL');

  protected onPointerDown(instanceId: InstanceId, event: PointerEvent): void {
    if (event.button === PRIMARY_BUTTON) this.grab.emit({ instanceId, event });
  }

  protected onHover(id: InstanceId, entry: Element): void {
    this.hover.set({ id, anchor: anchorOf(entry) });
  }

  protected onLeave(): void {
    this.hover.set(undefined);
  }
}
