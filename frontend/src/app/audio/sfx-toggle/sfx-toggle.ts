import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SFX_TEXT } from '../../i18n/strings.vi';
import { Sfx } from '../sfx';

@Component({
  selector: 'mm-sfx-toggle',
  template: `<button
    type="button"
    class="btn-pixel h-8 w-8 shrink-0 px-0"
    data-testid="sfx-toggle"
    [attr.aria-pressed]="sfx.muted()"
    [attr.aria-label]="text.mute"
    [attr.title]="text.mute"
    (click)="sfx.toggle()"
  >
    <img class="pixelated" [src]="icon()" alt="" width="16" height="16" />
  </button>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class SfxToggle {
  protected readonly sfx = inject(Sfx);
  protected readonly text = SFX_TEXT;
  protected readonly icon = computed(() =>
    this.sfx.muted() ? 'assets/ui/icon-sfx-off.png' : 'assets/ui/icon-sfx-on.png',
  );
}
