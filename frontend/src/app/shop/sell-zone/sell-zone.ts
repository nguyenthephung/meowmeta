import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SellPreview } from '../interaction/drag-scene';

const TONE: Readonly<Record<SellPreview['kind'], string>> = {
  REFUND: 'text-ember',
  NOT_SELLABLE: 'text-blush',
  NOT_OWNED: 'text-parchment',
  IDLE: 'text-tan',
};

function labelOf(preview: SellPreview): string {
  switch (preview.kind) {
    case 'REFUND':
      return `+${preview.gold}g`;
    case 'NOT_SELLABLE':
      return 'Túi này không bán được';
    case 'NOT_OWNED':
      return 'Chưa mua thì không bán được';
    case 'IDLE':
      return 'Thả đồ vào đây để bán';
  }
}

@Component({
  selector: 'mm-sell-zone',
  templateUrl: './sell-zone.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-end gap-2' },
})
export class SellZone {
  readonly preview = input.required<SellPreview>();

  protected readonly label = computed(() => labelOf(this.preview()));
  protected readonly tone = computed(() => TONE[this.preview().kind]);
  protected readonly active = computed(() => this.preview().kind !== 'IDLE');
  protected readonly refund = computed(() => {
    const preview = this.preview();
    return preview.kind === 'REFUND' ? preview.gold : undefined;
  });
}
