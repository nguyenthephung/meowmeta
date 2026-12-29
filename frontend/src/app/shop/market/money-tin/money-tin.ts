import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
@Component({
  selector: 'mm-money-tin',
  templateUrl: './money-tin.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative flex w-16 flex-col items-center gap-0.5',
    'aria-describedby': 'money-tin-hint',
    'data-testid': 'money-tin',
    '(pointerenter)': 'hovered.set(true)',
    '(pointerleave)': 'hovered.set(false)',
  },
})
export class MoneyTin {
  readonly holding = input(false);
  protected readonly hovered = signal(false);
  protected readonly hint = computed(() => this.hovered() && !this.holding());
}
