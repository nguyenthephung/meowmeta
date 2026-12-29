import type { Material } from '../api/contract';
import { foleyCueOf, type CueId, type FoleyGroup, type NamedCueId } from './audio-manifest';
import type { Synth, SynthWave } from './synth';

const synth = (wave: SynthWave, stepMs: number, notesHz: readonly number[]): Synth => ({
  wave,
  stepMs,
  notesHz,
});

const NAMED_FALLBACKS: Readonly<Record<NamedCueId, Synth>> = {
  'music.menu': synth('TRIANGLE', 400, [262, 330, 392, 330, 294, 349, 440, 349]),
  'music.shop': synth('TRIANGLE', 250, [392, 0, 494, 587, 0, 494, 440, 0, 523, 659, 0, 523]),
  'music.battle': synth(
    'SQUARE',
    150,
    [220, 220, 262, 220, 294, 220, 262, 330, 220, 220, 196, 247],
  ),
  'music.win': synth('TRIANGLE', 140, [523, 659, 784, 1047, 1047]),
  'music.lose': synth('TRIANGLE', 220, [392, 330, 262, 196, 196]),
  'sfx.coin': synth('SQUARE', 45, [1320, 1980]),
  'sfx.misplace': synth('SINE', 60, [160, 110]),
  'voice.cageMeow': synth('SINE', 80, [620, 780]),
};

interface FoleyTone {
  readonly wave: SynthWave;
  readonly handleHz: number;
  readonly impactHz: number;
}

const FOLEY_TONES: Readonly<Record<Material, FoleyTone>> = {
  METAL: { wave: 'TRIANGLE', handleHz: 1400, impactHz: 900 },
  CLOTH: { wave: 'NOISE', handleHz: 500, impactHz: 300 },
  LEATHER: { wave: 'NOISE', handleHz: 320, impactHz: 200 },
  PAPER: { wave: 'NOISE', handleHz: 1200, impactHz: 800 },
  WOOD: { wave: 'TRIANGLE', handleHz: 300, impactHz: 180 },
  GLASS: { wave: 'SINE', handleHz: 1800, impactHz: 1500 },
  CERAMIC: { wave: 'SINE', handleHz: 900, impactHz: 650 },
  FOOD: { wave: 'SINE', handleHz: 240, impactHz: 150 },
  CAT: { wave: 'SINE', handleHz: 620, impactHz: 520 },
};

const FOLEY_STEP_MS: Readonly<Record<FoleyGroup, number>> = { HANDLE: 50, IMPACT: 70 };
const FOLEY_VARIANT_STEP_HZ = 40;

const FOLEY_SECOND_NOTE_PERMILLE: Readonly<Record<FoleyGroup, number>> = {
  HANDLE: 1050,
  IMPACT: 700,
};

function foleyFallback(material: Material, group: FoleyGroup, variant: number): Synth {
  const { wave, handleHz, impactHz } = FOLEY_TONES[material];
  const first = (group === 'HANDLE' ? handleHz : impactHz) + variant * FOLEY_VARIANT_STEP_HZ;
  const second = Math.round((first * FOLEY_SECOND_NOTE_PERMILLE[group]) / 1000);
  return synth(wave, FOLEY_STEP_MS[group], [first, second]);
}

function isNamed(cueId: CueId): cueId is NamedCueId {
  return Object.hasOwn(NAMED_FALLBACKS, cueId);
}

export function fallbackSynth(cueId: CueId): Synth {
  if (isNamed(cueId)) return NAMED_FALLBACKS[cueId];
  const foley = foleyCueOf(cueId);
  if (foley === undefined) throw new Error(`cue ${cueId} has no synthesized fallback`);
  return foleyFallback(foley.material, foley.group, foley.variant);
}
