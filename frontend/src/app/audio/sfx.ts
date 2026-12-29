import { Injectable, inject } from '@angular/core';
import type { Material } from '../api/contract';
import type { ShopSlotIndex } from '../api/run-command';
import type { FxVoice } from '../catalog/catalog-parser';
import { AudioManager, type ChannelOutput } from './audio-manager';
import { isMeowDue } from './cage-meow';
import {
  ShopRoundFoleyCounter,
  foleyCue,
  type FoleyAction,
  type ShopFoleyAction,
  type ShopRound,
} from './foley';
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
const ITEM_VOICE_LOWPASS_HZ = 2000;
type VoiceTone = 'PLAIN' | 'SOFTENED';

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

function softened({ context, destination }: ChannelOutput): BiquadFilterNode {
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = ITEM_VOICE_LOWPASS_HZ;
  lowpass.connect(destination);
  return lowpass;
}

@Injectable({ providedIn: 'root' })
export class Sfx {
  private readonly audio = inject(AudioManager);
  private readonly shopFoley = new ShopRoundFoleyCounter();
  private readonly lastMeowContextTimeOfCompartment = new Map<ShopSlotIndex, number>();

  shop(cue: ShopSfx): void {
    this.play(SHOP_VOICES[cue], 1, 'PLAIN');
  }

  item(voice: FxVoice): void {
    this.play(itemVoice(voice), 1, 'SOFTENED');
  }

  coin(): void {
    this.audio.playIfDecoded('sfx.coin');
  }

  foley(material: Material, action: ShopFoleyAction, round: ShopRound): void {
    this.playFoley(material, action, this.shopFoley.next(round), 1);
  }

  cageMeow(slotIndex: ShopSlotIndex): void {
    const contextTime = this.audio.channelOutput('voice')?.context.currentTime;
    const lastMeow = this.lastMeowContextTimeOfCompartment.get(slotIndex);
    if (contextTime === undefined || !isMeowDue(lastMeow, contextTime)) return;
    this.lastMeowContextTimeOfCompartment.set(slotIndex, contextTime);
    this.audio.playIfDecoded('voice.cageMeow');
  }

  battle(cues: readonly SfxCue[]): void {
    for (const cue of cues) {
      switch (cue.family) {
        case 'IMPACT':
          this.playFoley(cue.material, 'HIT', cue.eventIndex, cue.pitchRatio);
          break;
        case 'ITEM':
          this.play(itemVoice(cue.voice), cue.pitchRatio, 'SOFTENED');
          break;
        default:
          this.play(BATTLE_VOICES[cue.family], cue.pitchRatio, 'PLAIN');
      }
    }
  }

  private playFoley(
    material: Material,
    action: FoleyAction,
    index: number,
    pitchRatio: number,
  ): void {
    const variants = this.audio.foleyVariants();
    if (variants === undefined) return;
    const { cueId, playbackRate, gain, companion } = foleyCue(material, action, index, variants);
    this.audio.playIfDecoded(cueId, { playbackRate: playbackRate * pitchRatio, gain });
    if (companion !== undefined) this.audio.playIfDecoded(companion);
  }

  private play(voice: SfxVoice, pitchRatio: number, tone: VoiceTone): void {
    const output = this.audio.channelOutput('sfx');
    if (output === undefined) return;
    const { context } = output;
    const start = context.currentTime;
    const end = start + voice.durationMs / 1000;
    const pitchHz = voice.pitchHz * pitchRatio;
    const lowpass = tone === 'SOFTENED' ? softened(output) : undefined;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(voice.gain, start);
    envelope.gain.exponentialRampToValueAtTime(SILENT_GAIN, end);
    envelope.connect(lowpass ?? output.destination);
    const { source, pitch } = voiceSource(output, voice.wave, envelope);
    pitch.setValueAtTime(pitchHz, start);
    pitch.exponentialRampToValueAtTime(pitchHz * voice.endPitchRatio, end);
    source.onended = () => {
      envelope.disconnect();
      lowpass?.disconnect();
    };
    source.start(start);
    source.stop(end);
  }
}
