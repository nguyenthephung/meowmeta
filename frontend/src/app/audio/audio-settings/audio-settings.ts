import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AUDIO_TEXT, COMMON_TEXT } from '../../i18n/strings.vi';
import { AudioManager } from '../audio-manager';
import { AUDIO_CHANNELS, MAX_VOLUME, isVolume, type AudioChannel } from '../audio-settings';

@Component({
  selector: 'mm-audio-settings',
  templateUrl: './audio-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative flex shrink-0',
    '(document:pointerdown)': 'closeIfOutside($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class AudioSettingsPanel {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly audio = inject(AudioManager);
  protected readonly text = AUDIO_TEXT;
  protected readonly common = COMMON_TEXT;
  protected readonly maxVolume = MAX_VOLUME;
  protected readonly open = signal(false);

  protected readonly title = computed(() => {
    const reason = this.audio.brokenReason();
    return reason === undefined ? AUDIO_TEXT.settings : AUDIO_TEXT.manifestBroken(reason);
  });

  protected readonly rows = computed(() => {
    const { channels } = this.audio.settings();
    return AUDIO_CHANNELS.map((channel) => ({
      channel,
      name: AUDIO_TEXT.channel[channel],
      ...channels[channel],
    }));
  });

  protected setVolume(channel: AudioChannel, slider: HTMLInputElement): void {
    const volume = slider.valueAsNumber;
    if (isVolume(volume)) this.audio.setVolume(channel, volume);
  }

  protected closeIfOutside(event: Event): void {
    const { target } = event;
    if (target instanceof Node && !this.host.nativeElement.contains(target)) this.open.set(false);
  }
}
