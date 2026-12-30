import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  InjectionToken,
  computed,
  inject,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PERMILLE } from '../api/contract-limits';
import { AUDIO_TEXT } from '../i18n/strings.vi';
import { applySettings, monoBuffer, openGraph, type AudioGraph, type Sound } from './audio-graph';
import {
  channelOfCue,
  foleyVariants,
  readAudioManifest,
  type AudioManifest,
  type Cue,
  type CueId,
  type FileCue,
  type LoopCueId,
  type ManifestRead,
  type StingerCueId,
  STINGER_CUE_IDS,
} from './audio-manifest';
import {
  SCENE_LOOP,
  SCENE_OF,
  endStinger,
  stingerEndsWith,
  type AudioScene,
  type AudioScreen,
} from './audio-scene';
import {
  isAudible,
  loadAudioSettings,
  saveAudioSettings,
  withChannel,
  type AudioChannel,
  type AudioSettings,
  type Volume,
} from './audio-settings';
import type { FoleyVariants } from './foley';
import { MusicDeck } from './music-deck';
import { synthSamples, type Synth } from './synth';

export const AUDIO_CONTEXT_FACTORY = new InjectionToken<() => AudioContext>(
  'AUDIO_CONTEXT_FACTORY',
  { providedIn: 'root', factory: () => () => new AudioContext() },
);

const AUDIO_ROOT = 'assets/audio';
export const MANIFEST_URL = `${AUDIO_ROOT}/audio-manifest.json`;
export type ManifestState = { readonly kind: 'LOADING' } | ManifestRead;

export interface ChannelOutput {
  readonly context: AudioContext;
  readonly destination: AudioNode;
  readonly noise: AudioBuffer;
}

export interface CueShape {
  readonly playbackRate: number;
  readonly gain: number;
  readonly headSeconds?: number;
}

const PLAIN: CueShape = { playbackRate: 1, gain: 1 };

interface Output {
  readonly graph: AudioGraph;
  readonly deck: MusicDeck;
  readonly manifest: AudioManifest;
}

function windowOf(document: Document): Window {
  const view = document.defaultView;
  if (view === null) throw new Error('audio needs a document with a window');
  return view;
}

@Injectable({ providedIn: 'root' })
export class AudioManager {
  private readonly createContext = inject(AUDIO_CONTEXT_FACTORY);
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly storage = windowOf(this.document).localStorage;
  private readonly stored = signal<AudioSettings>(loadAudioSettings(this.storage));
  private readonly manifestRead = signal<ManifestState>({ kind: 'LOADING' });
  private readonly sounds = new Map<CueId, Promise<Sound>>();
  private readonly decoded = new Map<CueId, Sound>();
  private readonly gestures = new AbortController();
  private gestured = false;
  private output: Output | undefined;
  private screen: AudioScreen | undefined;
  private loopNotBefore = 0;
  private previewing: AudioBufferSourceNode | undefined;
  readonly settings = this.stored.asReadonly();
  readonly manifest = this.manifestRead.asReadonly();
  readonly masterMuted = computed(() => this.stored().masterMuted);

  readonly brokenReason = computed(() => {
    const manifest = this.manifestRead();
    return manifest.kind === 'BROKEN' ? manifest.reason : undefined;
  });

  constructor() {
    const onGesture = () => {
      this.gestured = true;
      this.open();
    };
    const options = { capture: true, signal: this.gestures.signal };
    this.document.addEventListener('pointerdown', onGesture, options);
    this.document.addEventListener('keydown', onGesture, options);
    inject(DestroyRef).onDestroy(() => this.gestures.abort());
    void this.readManifest();
  }

  toggleMaster(): void {
    this.change({ ...this.stored(), masterMuted: !this.stored().masterMuted });
  }

  toggleChannel(channel: AudioChannel): void {
    const { muted } = this.stored().channels[channel];
    this.change(withChannel(this.stored(), channel, { muted: !muted }));
  }

  setVolume(channel: AudioChannel, volume: Volume): void {
    this.change(withChannel(this.stored(), channel, { volume }));
  }

  enterScreen(screen: AudioScreen): void {
    const previous = this.screen;
    if (previous === screen) return;
    this.screen = screen;
    const output = this.output;
    if (output === undefined) return;
    const from = previous === undefined ? undefined : SCENE_OF[previous];
    const to = SCENE_OF[screen];
    if (from === 'SHOP' && to !== 'SHOP') output.deck.releaseDuck();
    if (from !== undefined && stingerEndsWith(from, to)) output.deck.fadeStinger();
    const stinger = endStinger(previous, screen);
    this.loopNotBefore = (stinger === undefined ? undefined : this.playStinger(stinger)) ?? 0;
    this.warm(output, to);
    this.syncLoop(output);
  }

  playStinger(cueId: StingerCueId): number | undefined {
    const sound = this.decoded.get(cueId);
    const output = this.output;
    if (output === undefined || sound === undefined || !this.audible('music')) return undefined;
    return output.deck.playStinger(sound);
  }

  duckMusicFor(holdMs: number): void {
    this.output?.deck.duckFor(holdMs);
  }
  releaseMusicDuck(): void {
    this.output?.deck.releaseDuck();
  }

  channelOutput(channel: AudioChannel): ChannelOutput | undefined {
    const graph = this.output?.graph;
    if (graph === undefined || !this.audible(channel)) return undefined;
    return { context: graph.context, destination: graph.channels[channel], noise: graph.noise };
  }

  foleyVariants(): FoleyVariants | undefined {
    const manifest = this.output?.manifest;
    return manifest === undefined
      ? undefined
      : (material, group) => foleyVariants(manifest, material, group);
  }

  playIfDecoded(cueId: CueId, shape: CueShape = PLAIN): void {
    const sound = this.decoded.get(cueId);
    if (sound !== undefined) this.start(sound, channelOfCue(cueId), shape);
  }

  async preview(cueId: CueId): Promise<void> {
    const output = this.output;
    if (output === undefined) return;
    const { channel } = this.cue(output.manifest, cueId);
    const sound = await this.sound(output, cueId);
    this.previewing?.stop();
    this.previewing = this.start(sound, channel, PLAIN);
  }

  private start(
    sound: Sound,
    channel: AudioChannel,
    { playbackRate, gain, headSeconds }: CueShape,
  ): AudioBufferSourceNode | undefined {
    const out = this.channelOutput(channel);
    if (out === undefined) return undefined;
    const source = out.context.createBufferSource();
    source.buffer = sound.buffer;
    source.playbackRate.value = playbackRate;
    const level = out.context.createGain();
    level.gain.value = sound.gain * gain;
    source.connect(level);
    level.connect(out.destination);
    source.onended = () => level.disconnect();
    if (headSeconds === undefined) source.start();
    else source.start(0, 0, headSeconds);
    return source;
  }

  private async readManifest(): Promise<void> {
    this.manifestRead.set(await this.fetchManifest());
    this.open();
  }

  private async fetchManifest(): Promise<ManifestRead> {
    try {
      return readAudioManifest(await firstValueFrom(this.http.get<unknown>(MANIFEST_URL)));
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        return { kind: 'BROKEN', reason: AUDIO_TEXT.manifestUnreadable };
      }
      throw error;
    }
  }

  private open(): void {
    const manifest = this.manifestRead();
    if (!this.gestured || manifest.kind !== 'OK') return;
    const output = this.output ?? this.createOutput(manifest.manifest);
    void this.resumeUntilRunning(output.graph.context);
  }

  private createOutput(manifest: AudioManifest): Output {
    const graph = openGraph(this.createContext(), this.stored());
    const output: Output = { graph, deck: new MusicDeck(graph), manifest };
    this.output = output;
    void this.preload(output);
    return output;
  }

  private async resumeUntilRunning(context: AudioContext): Promise<void> {
    await context.resume();
    if (context.state === 'running') this.gestures.abort();
  }

  private async preload(output: Output): Promise<void> {
    const scene = this.screen === undefined ? undefined : SCENE_OF[this.screen];
    const loop = scene === undefined ? undefined : SCENE_LOOP[scene];
    if (scene !== undefined) this.warm(output, scene);
    try {
      if (loop !== undefined) await this.sound(output, loop);
    } finally {
      for (const [cueId, cue] of output.manifest.cues) {
        if (cue.channel !== 'music') void this.sound(output, cueId);
      }
    }
  }

  private warm(output: Output, scene: AudioScene): void {
    const loop = SCENE_LOOP[scene];
    if (loop !== undefined) void this.sound(output, loop);
    if (scene === 'BATTLE') for (const cueId of STINGER_CUE_IDS) void this.sound(output, cueId);
  }

  private wantedLoop(): LoopCueId | undefined {
    if (this.screen === undefined || !this.audible('music')) return undefined;
    return SCENE_LOOP[SCENE_OF[this.screen]];
  }

  private syncLoop(output: Output): void {
    const cueId = this.wantedLoop();
    if (cueId === output.deck.loopCue()) return;
    const sound = cueId === undefined ? undefined : this.decoded.get(cueId);
    output.deck.crossfadeTo(
      cueId === undefined || sound === undefined
        ? undefined
        : { cueId, sound, notBefore: this.loopNotBefore },
    );
  }

  private change(settings: AudioSettings): void {
    this.stored.set(settings);
    saveAudioSettings(this.storage, settings);
    const output = this.output;
    if (output === undefined) return;
    applySettings(output.graph, settings);
    this.syncLoop(output);
  }

  private audible(channel: AudioChannel): boolean {
    return isAudible(this.stored(), channel);
  }

  private cue(manifest: AudioManifest, cueId: CueId): Cue {
    const cue = manifest.cues.get(cueId);
    if (cue === undefined) throw new Error(`cue ${cueId} is not in the audio manifest`);
    return cue;
  }

  private sound(output: Output, cueId: CueId): Promise<Sound> {
    const loading = this.sounds.get(cueId) ?? this.load(output, cueId);
    this.sounds.set(cueId, loading);
    return loading;
  }

  private async load(output: Output, cueId: CueId): Promise<Sound> {
    const { graph, manifest } = output;
    const cue = this.cue(manifest, cueId);
    const sound =
      cue.source === 'FILE'
        ? await this.fileSound(graph, cueId, cue)
        : this.synthSound(graph, cue.synth, cue.gainPermille);
    this.decoded.set(cueId, sound);
    if (cueId === this.wantedLoop()) this.syncLoop(output);
    return sound;
  }

  private async fileSound(graph: AudioGraph, cueId: CueId, cue: FileCue): Promise<Sound> {
    const url = `${AUDIO_ROOT}/${cue.path}`;
    const { loop } = cue;
    return {
      buffer: await this.decodedFile(graph, url).catch((cause: unknown) => {
        throw new Error(`audio cue ${cueId}: ${url} did not load or decode`, { cause });
      }),
      gain: cue.gainPermille / PERMILLE,
      loop:
        loop === undefined
          ? undefined
          : { startSeconds: loop.startMs / 1000, endSeconds: loop.endMs / 1000 },
    };
  }

  private async decodedFile({ context }: AudioGraph, url: string): Promise<AudioBuffer> {
    const bytes = await firstValueFrom(this.http.get(url, { responseType: 'arraybuffer' }));
    return context.decodeAudioData(bytes);
  }

  private synthSound({ context }: AudioGraph, synth: Synth, gainPermille: number): Sound {
    return {
      buffer: monoBuffer(context, synthSamples(synth, context.sampleRate)),
      gain: gainPermille / PERMILLE,
      loop: undefined,
    };
  }
}
