import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Side } from '../../../api/contract';
import type { DamageNumberView } from '../fx-nodes';
@Component({
  selector: 'mm-damage-numbers',
  templateUrl: './damage-numbers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-0 block' },
})
export class DamageNumbers {
  readonly side = input.required<Side>();
  readonly numbers = input.required<readonly DamageNumberView[]>();
}
