import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { SubclassCode } from '../api/contract';
import type { SubclassOffer } from '../api/run-state';
import type { GameCatalog } from '../catalog/catalog-parser';
import type { RecipeCode } from '../shop/discovered-recipes';
import { ItemTooltip } from '../shop/tooltip/item-tooltip';
import { anchorOf, type TooltipAnchor } from '../shop/tooltip/tooltip-view';
import { subclassCards } from './subclass-view';

export const NO_ROOM_WARNING = 'Balo và Storage Box đã đầy: Thánh Vật sẽ không được đặt';

@Component({
  selector: 'mm-subclass-select',
  imports: [ItemTooltip],
  templateUrl: './subclass-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubclassSelect {
  readonly offer = input.required<SubclassOffer>();
  readonly catalog = input.required<GameCatalog>();
  readonly discovered = input.required<ReadonlySet<RecipeCode>>();
  readonly hasRoom = input.required<boolean>();
  readonly busy = input(false);
  readonly message = input<string>();
  readonly chosen = output<SubclassCode>();
  private readonly hover = signal<{ code: SubclassCode; anchor: TooltipAnchor } | undefined>(
    undefined,
  );
  protected readonly noRoomWarning = NO_ROOM_WARNING;
  protected readonly cards = computed(() =>
    subclassCards(this.offer(), this.catalog(), this.discovered()),
  );
  protected readonly tooltip = computed(() => {
    const hover = this.hover();
    const card = this.cards().find(({ code }) => code === hover?.code);
    return hover === undefined || card === undefined
      ? undefined
      : { view: card.tooltip, anchor: hover.anchor };
  });

  protected onHover(code: SubclassCode, card: Element): void {
    this.hover.set({ code, anchor: anchorOf(card) });
  }

  protected onLeave(): void {
    this.hover.set(undefined);
  }
}
