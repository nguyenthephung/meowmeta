import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AUDIO_TEXT } from '../../i18n/strings.vi';
import { AudioManager } from '../audio-manager';

@Component({
  selector: 'mm-sfx-toggle',
  template: `<button
    type="button"
    class="btn-pixel h-8 w-8 shrink-0 px-0"
    data-testid="sfx-toggle"
    [disabled]="audio.brokenReason() !== undefined"
    [attr.aria-pressed]="audio.masterMuted()"
    [attr.aria-label]="text.mute"
    [attr.title]="title()"
    (click)="audio.toggleMaster()"
  >
    <img class="pixelated" [src]="icon()" alt="" width="16" height="16" />
  </button>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class SfxToggle {
  protected readonly audio = inject(AudioManager);
  protected readonly text = AUDIO_TEXT;

  protected readonly title = computed(() => {
    const reason = this.audio.brokenReason();
    return reason === undefined ? AUDIO_TEXT.mute : AUDIO_TEXT.manifestBroken(reason);
  });

  protected readonly icon = computed(() =>
    this.audio.masterMuted() ? 'assets/ui/icon-sfx-off.webp' : 'assets/ui/icon-sfx-on.webp',
  );
}
