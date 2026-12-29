import { Directive, effect, inject, input, untracked } from '@angular/core';
import { AudioManager } from './audio-manager';
import type { AudioScreen } from './audio-scene';

@Directive({ selector: '[mmAudioScreen]' })
export class AudioScreenDirective {
  readonly mmAudioScreen = input.required<AudioScreen>();

  constructor() {
    const audio = inject(AudioManager);
    effect(() => {
      const screen = this.mmAudioScreen();
      untracked(() => audio.enterScreen(screen));
    });
  }
}
