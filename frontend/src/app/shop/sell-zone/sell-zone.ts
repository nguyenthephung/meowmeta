import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SellPreview } from '../interaction/drag-scene';

const TONE: Readonly<Record<SellPreview['kind'], string>> = {
  REFUND: 'text-ember',
  NOT_SELLABLE: 'text-danger',
  NOT_OWNED: 'text-blush',
  IDLE: 'text-tan',
};
const FRAME: Readonly<Record<SellPreview['kind'], string>> = {
  REFUND: 'border-ember bg-ember/15',
  NOT_SELLABLE: 'border-danger',
  NOT_OWNED: 'border-blush',
  IDLE: 'border-copper pixel-cell-locked',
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
})
export class SellZone {
  readonly preview = input.required<SellPreview>();

  protected readonly label = computed(() => labelOf(this.preview()));
  protected readonly tone = computed(() => TONE[this.preview().kind]);
  protected readonly frame = computed(() => FRAME[this.preview().kind]);
}
