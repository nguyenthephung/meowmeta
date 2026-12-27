import { ChangeDetectionStrategy, Component } from '@angular/core';
@Component({
  selector: 'mm-money-tin',
  templateUrl: './money-tin.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    role: 'img',
    'aria-label': 'Lon tiền của Dì Tư',
    'data-testid': 'money-tin',
  },
})
export class MoneyTin {}
