import { synthDurationMs, synthSamples, type Synth, type SynthWave } from './synth';

const RATE = 8000;
const WAVES: readonly SynthWave[] = ['SINE', 'SQUARE', 'SAWTOOTH', 'TRIANGLE', 'NOISE'];
const peak = (samples: Float32Array) => samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);

describe('synthSamples', () => {
  it('renders stepMs of samples per note', () => {
    const synth: Synth = { wave: 'SINE', stepMs: 50, notesHz: [440, 0, 880] };
    expect(synthSamples(synth, RATE)).toHaveLength(3 * 400);
    expect(synthDurationMs(synth)).toBe(150);
  });

  it('keeps a rest silent and every note inside ±0.5', () => {
    for (const wave of WAVES) {
      const samples = synthSamples({ wave, stepMs: 50, notesHz: [0, 440] }, RATE);
      expect(peak(samples.subarray(0, 400))).toBe(0);
      expect(peak(samples.subarray(400))).toBeGreaterThan(0.2);
      expect(peak(samples)).toBeLessThanOrEqual(0.5);
    }
  });

  it('starts and ends each note near silence so notes do not click', () => {
    const samples = synthSamples({ wave: 'SQUARE', stepMs: 50, notesHz: [440, 440] }, RATE);
    for (const edge of [0, 399, 400, 799]) expect(Math.abs(samples[edge] ?? 1)).toBeLessThan(0.05);
  });

  it('renders the same samples every time, noise included', () => {
    const synth: Synth = { wave: 'NOISE', stepMs: 60, notesHz: [900, 300] };
    expect(synthSamples(synth, RATE)).toEqual(synthSamples(synth, RATE));
  });
});
