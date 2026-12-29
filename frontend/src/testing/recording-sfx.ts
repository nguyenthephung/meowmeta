import type { Provider } from '@angular/core';
import type { Material } from '../app/api/contract';
import type { ShopSlotIndex } from '../app/api/run-command';
import type { ShopFoleyAction, ShopRound } from '../app/audio/foley';
import { Sfx } from '../app/audio/sfx';
import type { SfxCue } from '../app/audio/sfx-cues';
import type { ShopSfx } from '../app/audio/sfx-voices';
import type { FxVoice } from '../app/catalog/catalog-parser';

export interface RecordedFoley {
  readonly material: Material;
  readonly action: ShopFoleyAction;
  readonly round: ShopRound;
}

type PublicSfx = Pick<Sfx, 'shop' | 'item' | 'battle' | 'coin' | 'foley' | 'cageMeow'>;

export class RecordingSfx implements PublicSfx {
  readonly played: (ShopSfx | FxVoice | SfxCue)[] = [];
  readonly foleys: RecordedFoley[] = [];
  readonly meows: ShopSlotIndex[] = [];
  coins = 0;

  shop(cue: ShopSfx): void {
    this.played.push(cue);
  }

  item(voice: FxVoice): void {
    this.played.push(voice);
  }

  battle(cues: readonly SfxCue[]): void {
    this.played.push(...cues);
  }

  coin(): void {
    this.coins += 1;
  }

  foley(material: Material, action: ShopFoleyAction, round: ShopRound): void {
    this.foleys.push({ material, action, round });
  }

  cageMeow(slotIndex: ShopSlotIndex): void {
    this.meows.push(slotIndex);
  }
}

export const RECORDING_SFX: Provider = { provide: Sfx, useClass: RecordingSfx };
