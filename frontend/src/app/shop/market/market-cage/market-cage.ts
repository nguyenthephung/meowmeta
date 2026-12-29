import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { MarketRect } from '../market-layout';
import { MARKET_TEXT } from '../../../i18n/strings.vi';

@Component({
  selector: 'mm-market-cage',
  templateUrl: './market-cage.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'market-cage absolute block',
    role: 'group',
    '[attr.aria-label]': 'text.cage',
    'data-testid': 'market-cage',
    '[class.saturate-40]': 'empty()',
    '[style.left.px]': 'rect().left',
    '[style.top.px]': 'rect().top',
    '[style.width.px]': 'rect().width',
    '[style.height.px]': 'rect().height',
  },
})
export class MarketCage {
  protected readonly text = MARKET_TEXT;
  readonly rect = input.required<MarketRect>();
  readonly empty = input.required<boolean>();
  readonly doorOpen = input.required<boolean>();
}
