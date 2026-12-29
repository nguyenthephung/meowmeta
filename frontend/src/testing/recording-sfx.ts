import { signal, type Provider } from '@angular/core';
import { Sfx } from '../app/audio/sfx';
import type { SfxCue } from '../app/audio/sfx-cues';
import type { ShopSfx } from '../app/audio/sfx-voices';

export class RecordingSfx implements Pick<Sfx, 'muted' | 'toggle' | 'shop' | 'battle'> {
  readonly played: (ShopSfx | SfxCue)[] = [];
  private readonly off = signal(false);
  readonly muted = this.off.asReadonly();
  toggle(): void {
    this.off.update((off) => !off);
  }
  shop(cue: ShopSfx): void {
    this.played.push(cue);
  }
  battle(cues: readonly SfxCue[]): void {
    this.played.push(...cues);
  }
}

export const RECORDING_SFX: Provider = { provide: Sfx, useClass: RecordingSfx };
