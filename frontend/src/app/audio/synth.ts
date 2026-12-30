import type { FX_WAVES } from '../api/contract';

export type SynthWave = (typeof FX_WAVES)[number];

export interface Synth {
  readonly wave: SynthWave;
  readonly stepMs: number;
  readonly notesHz: readonly number[];
}

const ATTACK_MS = 5;
const RELEASE_SHARE = 0.25;
export const NOISE_SEED = 0x9e3779b9;
const NOISE_HOLDS_PER_CYCLE = 2;
const PEAK = 0.5;

export function nextNoise(state: number): number {
  let next = state;
  next ^= next << 13;
  next ^= next >>> 17;
  next ^= next << 5;
  return next;
}

export function noiseSample(state: number): number {
  return (state >>> 0) / 0x80000000 - 1;
}

function tone(wave: Exclude<SynthWave, 'NOISE'>, phase: number): number {
  const turn = phase - Math.floor(phase);
  switch (wave) {
    case 'SINE':
      return Math.sin(2 * Math.PI * turn);
    case 'SQUARE':
      return turn < 0.5 ? 1 : -1;
    case 'SAWTOOTH':
      return 2 * turn - 1;
    case 'TRIANGLE':
      return 1 - 4 * Math.abs(turn - 0.5);
  }
}

function envelope(index: number, length: number, attack: number): number {
  const release = Math.max(1, Math.floor(length * RELEASE_SHARE));
  return Math.min(1, (index + 1) / attack, (length - index) / release);
}

export function synthDurationMs({ stepMs, notesHz }: Synth): number {
  return stepMs * notesHz.length;
}

export function synthSamples(
  { wave, stepMs, notesHz }: Synth,
  sampleRate: number,
): Float32Array<ArrayBuffer> {
  const step = Math.max(1, Math.round((stepMs * sampleRate) / 1000));
  const attack = Math.max(1, Math.round((ATTACK_MS * sampleRate) / 1000));
  const samples = new Float32Array(step * notesHz.length);
  let noise = NOISE_SEED;
  notesHz.forEach((hz, note) => {
    if (hz === 0) return;
    const hold = Math.max(1, Math.round(sampleRate / (hz * NOISE_HOLDS_PER_CYCLE)));
    for (let index = 0; index < step; index++) {
      if (wave === 'NOISE' && index % hold === 0) noise = nextNoise(noise);
      const value = wave === 'NOISE' ? noiseSample(noise) : tone(wave, (hz * index) / sampleRate);
      samples[note * step + index] = PEAK * value * envelope(index, step, attack);
    }
  });
  return samples;
}
