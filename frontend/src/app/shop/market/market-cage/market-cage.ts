import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { MarketRect } from '../market-layout';

@Component({
  selector: 'mm-market-cage',
  templateUrl: './market-cage.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'market-cage absolute block',
    role: 'group',
    'aria-label': 'Lồng Mèo Meme',
    'data-testid': 'market-cage',
    '[class.saturate-40]': 'empty()',
    '[style.left.px]': 'rect().left',
    '[style.top.px]': 'rect().top',
    '[style.width.px]': 'rect().width',
    '[style.height.px]': 'rect().height',
  },
})
export class MarketCage {
  readonly rect = input.required<MarketRect>();
  readonly empty = input.required<boolean>();
  readonly doorOpen = input.required<boolean>();
}
