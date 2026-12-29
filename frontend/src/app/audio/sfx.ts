import { Injectable, inject } from '@angular/core';
import type { FxVoice } from '../catalog/catalog-parser';
import { AudioManager, type ChannelOutput } from './audio-manager';
import {
  BATTLE_VOICES,
  SHOP_VOICES,
  itemVoice,
  type ShopSfx,
  type SfxVoice,
  type SfxWave,
} from './sfx-voices';
import type { SfxCue } from './sfx-cues';

const SILENT_GAIN = 0.0001;
const NOISE_FILTER_Q = 4;

interface VoiceSource {
  readonly source: AudioScheduledSourceNode;
  readonly pitch: AudioParam;
}

function voiceSource(
  { context, noise }: ChannelOutput,
  wave: SfxWave,
  into: AudioNode,
): VoiceSource {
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

@Injectable({ providedIn: 'root' })
export class Sfx {
  private readonly audio = inject(AudioManager);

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

  private play(voice: SfxVoice, pitchRatio: number): void {
    const output = this.audio.channelOutput('sfx');
    if (output === undefined) return;
    const { context, destination } = output;
    const start = context.currentTime;
    const end = start + voice.durationMs / 1000;
    const pitchHz = voice.pitchHz * pitchRatio;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(voice.gain, start);
    envelope.gain.exponentialRampToValueAtTime(SILENT_GAIN, end);
    envelope.connect(destination);
    const { source, pitch } = voiceSource(output, voice.wave, envelope);
    pitch.setValueAtTime(pitchHz, start);
    pitch.exponentialRampToValueAtTime(pitchHz * voice.endPitchRatio, end);
    source.onended = () => envelope.disconnect();
    source.start(start);
    source.stop(end);
  }
}
