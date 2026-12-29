import type { FxVoice } from '../catalog/catalog-parser';
import type { SfxFamily } from './sfx-cues';
export type SfxWave = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
export interface SfxVoice {
  readonly wave: SfxWave;
  readonly pitchHz: number;
  readonly durationMs: number;
  readonly gain: number;
  readonly endPitchRatio: number;
}
export type ShopSfx = 'COIN' | 'ROPE' | 'TARP' | 'CRATE' | 'MEOW' | 'EVOLVE' | 'TAP' | 'BROKE';

const voice = (
  wave: SfxWave,
  pitchHz: number,
  durationMs: number,
  gain: number,
  endPitchRatio = 1,
): SfxVoice => ({ wave, pitchHz, durationMs, gain, endPitchRatio });

export const BATTLE_VOICES: Readonly<Record<SfxFamily, SfxVoice>> = {
  HIT: voice('square', 220, 70, 0.25, 0.5),
  CRIT: voice('sawtooth', 330, 140, 0.35, 0.4),
  BLOCK: voice('triangle', 520, 90, 0.3, 0.8),
  BURN: voice('noise', 900, 160, 0.18, 0.6),
  POISON: voice('sine', 180, 180, 0.3, 1.6),
  HEAL: voice('triangle', 660, 200, 0.25, 1.5),
  VAMPIRISM: voice('sawtooth', 300, 180, 0.2, 0.6),
  THORNS: voice('square', 880, 60, 0.18, 0.7),
  COLD: voice('sine', 1320, 220, 0.2, 1.2),
  DIVINE_SHIELD: voice('triangle', 990, 260, 0.3, 0.5),
  REVIVE: voice('sine', 440, 420, 0.3, 2),
  LASER: voice('square', 1760, 150, 0.15, 0.5),
  LIGHTNING: voice('noise', 1600, 200, 0.25, 0.4),
};

const FX_VOICE_GAIN = 0.25;
const FX_WAVE: Readonly<Record<FxVoice['wave'], SfxWave>> = {
  SINE: 'sine',
  SQUARE: 'square',
  SAWTOOTH: 'sawtooth',
  TRIANGLE: 'triangle',
  NOISE: 'noise',
};
export function itemVoice({ wave, pitchHz, durationMs }: FxVoice): SfxVoice {
  return voice(FX_WAVE[wave], pitchHz, durationMs, FX_VOICE_GAIN);
}
export const SHOP_VOICES: Readonly<Record<ShopSfx, SfxVoice>> = {
  COIN: voice('square', 1320, 90, 0.2, 1.5),
  ROPE: voice('sawtooth', 160, 120, 0.2, 1.8),
  TARP: voice('noise', 400, 260, 0.2, 0.5),
  CRATE: voice('triangle', 140, 200, 0.3, 0.7),
  MEOW: voice('sawtooth', 700, 320, 0.15, 0.6),
  EVOLVE: voice('triangle', 440, 500, 0.3, 2),
  TAP: voice('square', 600, 40, 0.12, 0.8),
  BROKE: voice('square', 240, 300, 0.2, 0.5),
};
