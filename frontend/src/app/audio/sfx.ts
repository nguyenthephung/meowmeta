import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  InjectionToken,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { FxVoice } from '../catalog/catalog-parser';
import {
  BATTLE_VOICES,
  SHOP_VOICES,
  itemVoice,
  type ShopSfx,
  type SfxVoice,
  type SfxWave,
} from './sfx-voices';
import type { SfxCue } from './sfx-cues';
import { SFX_STORAGE_KEY, parseSfxSetting, type SfxSetting } from './sfx-setting';

export const MASTER_GAIN = 0.6;
const NOISE_SECONDS = 1;
const SILENT_GAIN = 0.0001;
const NOISE_FILTER_Q = 4;

export const AUDIO_CONTEXT_FACTORY = new InjectionToken<() => AudioContext>(
  'AUDIO_CONTEXT_FACTORY',
  { providedIn: 'root', factory: () => () => new AudioContext() },
);

interface AudioOutput {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly noise: AudioBuffer;
}

function noiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let state = 0x9e3779b9;
  for (let i = 0; i < samples.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    samples[i] = (state >>> 0) / 0x80000000 - 1;
  }
  return buffer;
}

function openOutput(context: AudioContext): AudioOutput {
  const master = context.createGain();
  master.gain.value = MASTER_GAIN;
  const compressor = context.createDynamicsCompressor();
  master.connect(compressor);
  compressor.connect(context.destination);
  return { context, master, noise: noiseBuffer(context) };
}

interface VoiceSource {
  readonly source: AudioScheduledSourceNode;
  readonly pitch: AudioParam;
}

function voiceSource({ context, noise }: AudioOutput, wave: SfxWave, into: AudioNode): VoiceSource {
  if (wave === 'noise') {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = NOISE_FILTER_Q;
    source.connect(filter);
    filter.connect(into);
    return { source, pitch: filter.frequency };
  }
  const oscillator = context.createOscillator();
  oscillator.type = wave;
  oscillator.connect(into);
  return { source: oscillator, pitch: oscillator.frequency };
}

function windowOf(document: Document): Window {
  const view = document.defaultView;
  if (view === null) throw new Error('SFX needs a document with a window');
  return view;
}

@Injectable({ providedIn: 'root' })
export class Sfx {
  private readonly createContext = inject(AUDIO_CONTEXT_FACTORY);
  private readonly document = inject(DOCUMENT);
  private readonly storage = windowOf(this.document).localStorage;
  private readonly setting = signal<SfxSetting>(
    parseSfxSetting(this.storage.getItem(SFX_STORAGE_KEY)),
  );
  private output: AudioOutput | undefined;
  readonly muted = computed(() => this.setting() === 'off');

  constructor() {
    const listening = new AbortController();
    const unlock = () => {
      listening.abort();
      this.unlock();
    };
    const options = { capture: true, signal: listening.signal };
    this.document.addEventListener('pointerdown', unlock, options);
    this.document.addEventListener('keydown', unlock, options);
    inject(DestroyRef).onDestroy(() => listening.abort());
  }

  toggle(): void {
    const next: SfxSetting = this.muted() ? 'on' : 'off';
    this.setting.set(next);
    this.storage.setItem(SFX_STORAGE_KEY, next);
  }

  shop(cue: ShopSfx): void {
    this.play(SHOP_VOICES[cue], 1);
  }

  item(voice: FxVoice): void {
    this.play(itemVoice(voice), 1);
  }
  battle(cues: readonly SfxCue[]): void {
    for (const cue of cues) {
      const voice = cue.family === 'ITEM' ? itemVoice(cue.voice) : BATTLE_VOICES[cue.family];
      this.play(voice, cue.pitchRatio);
    }
  }

  private unlock(): void {
    const context = this.createContext();
    this.output = openOutput(context);
    void context.resume();
  }

  private play(voice: SfxVoice, pitchRatio: number): void {
    const output = this.output;
    if (output === undefined || this.muted()) return;
    const { context, master } = output;
    const start = context.currentTime;
    const end = start + voice.durationMs / 1000;
    const pitchHz = voice.pitchHz * pitchRatio;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(voice.gain, start);
    envelope.gain.exponentialRampToValueAtTime(SILENT_GAIN, end);
    envelope.connect(master);
    const { source, pitch } = voiceSource(output, voice.wave, envelope);
    pitch.setValueAtTime(pitchHz, start);
    pitch.exponentialRampToValueAtTime(pitchHz * voice.endPitchRatio, end);
    source.onended = () => envelope.disconnect();
    source.start(start);
    source.stop(end);
  }
}
