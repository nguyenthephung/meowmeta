import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CritHit } from '../battle-fx';

const FLASH_OPACITY: readonly number[] = [0.45, 0.2];

@Component({
  selector: 'mm-crit-flash',
  templateUrl: './crit-flash.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-0 block' },
})
export class CritFlash {
  readonly flash = input.required<CritHit | undefined>();
  protected readonly opacity = computed(() => {
    const flash = this.flash();
    return flash === undefined ? 0 : (FLASH_OPACITY[flash.ticksSinceAttack] ?? 0);
  });
}
