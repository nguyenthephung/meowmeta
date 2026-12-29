import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MARKET_TEXT } from '../../../i18n/strings.vi';

@Component({
  selector: 'mm-money-tin',
  templateUrl: './money-tin.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative flex w-16 flex-col items-center gap-0.5',
    'data-testid': 'money-tin',
  },
})
export class MoneyTin {
  protected readonly text = MARKET_TEXT;
}
