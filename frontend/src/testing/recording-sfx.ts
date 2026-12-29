import { signal, type Provider } from '@angular/core';
import { Sfx } from '../app/audio/sfx';
import type { SfxCue } from '../app/audio/sfx-cues';
import type { ShopSfx } from '../app/audio/sfx-voices';
import type { FxVoice } from '../app/catalog/catalog-parser';
export class RecordingSfx implements Pick<Sfx, 'muted' | 'toggle' | 'shop' | 'item' | 'battle'> {
  readonly played: (ShopSfx | FxVoice | SfxCue)[] = [];
  private readonly off = signal(false);
  readonly muted = this.off.asReadonly();
  toggle(): void {
    this.off.update((off) => !off);
  }
  shop(cue: ShopSfx): void {
    this.played.push(cue);
  }
  item(voice: FxVoice): void {
    this.played.push(voice);
  }
  battle(cues: readonly SfxCue[]): void {
    this.played.push(...cues);
  }
}

export const RECORDING_SFX: Provider = { provide: Sfx, useClass: RecordingSfx };
