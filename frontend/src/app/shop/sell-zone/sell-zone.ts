import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DEFAULT_SELL_REFUND_PERMILLE, PERMILLE } from '../../api/contract-limits';
import type { SellPreview } from '../interaction/drag-scene';
import { SELL_TEXT } from '../../i18n/strings.vi';

const TONE: Readonly<Record<SellPreview['kind'], string>> = {
  REFUND: 'text-ember',
  NOT_SELLABLE: 'text-blush',
  NOT_OWNED: 'text-parchment',
  IDLE: 'text-tan',
};

function labelOf(preview: SellPreview): string {
  switch (preview.kind) {
    case 'REFUND':
      return SELL_TEXT.refundLabel(preview.gold);
    case 'NOT_SELLABLE':
      return SELL_TEXT.notSellable;
    case 'NOT_OWNED':
      return SELL_TEXT.notOwned;
    case 'IDLE':
      return SELL_TEXT.idle;
  }
}

@Component({
  selector: 'mm-sell-zone',
  templateUrl: './sell-zone.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-end gap-2' },
})
export class SellZone {
  protected readonly text = SELL_TEXT;
  readonly preview = input.required<SellPreview>();
  readonly selling = input<number>();
  readonly holding = input(false);
  protected readonly hovered = signal(false);
  protected readonly hint = computed(() => this.hovered() && !this.holding());
  protected readonly refundPercent = (DEFAULT_SELL_REFUND_PERMILLE * 100) / PERMILLE;

  protected readonly label = computed(() => labelOf(this.preview()));
  protected readonly tone = computed(() => TONE[this.preview().kind]);
  protected readonly active = computed(() => this.preview().kind !== 'IDLE');
  protected readonly refund = computed(() => {
    const preview = this.preview();
    return preview.kind === 'REFUND' ? preview.gold : undefined;
  });
}
