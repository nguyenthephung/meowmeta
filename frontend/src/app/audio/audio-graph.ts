import {
  AUDIO_CHANNELS,
  channelGain,
  type AudioChannel,
  type AudioSettings,
} from './audio-settings';
import { nextNoise, noiseSample } from './synth';

const MASTER_GAIN = 0.6;
const NOISE_SECONDS = 1;
const NOISE_SEED = 0x9e3779b9;

export interface AudioGraph {
  readonly context: AudioContext;
  readonly channels: Readonly<Record<AudioChannel, GainNode>>;
  readonly musicDuck: GainNode;
  readonly noise: AudioBuffer;
}

export interface Sound {
  readonly buffer: AudioBuffer;
  readonly gain: number;
  readonly loop: { readonly startSeconds: number; readonly endSeconds: number } | undefined;
}

function noiseBuffer(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let state = NOISE_SEED;
  for (let index = 0; index < samples.length; index++) {
    state = nextNoise(state);
    samples[index] = noiseSample(state);
  }
  return buffer;
}

export function applySettings({ channels }: AudioGraph, settings: AudioSettings): void {
  for (const channel of AUDIO_CHANNELS) {
    channels[channel].gain.value = channelGain(settings, channel);
  }
}

export function openGraph(context: AudioContext, settings: AudioSettings): AudioGraph {
  const master = context.createGain();
  master.gain.value = MASTER_GAIN;
  const compressor = context.createDynamicsCompressor();
  master.connect(compressor);
  compressor.connect(context.destination);
  const channel = (): GainNode => {
    const gain = context.createGain();
    gain.connect(master);
    return gain;
  };
  const channels = { music: channel(), sfx: channel(), voice: channel() };
  const musicDuck = context.createGain();
  musicDuck.connect(channels.music);
  const graph: AudioGraph = { context, channels, musicDuck, noise: noiseBuffer(context) };
  applySettings(graph, settings);
  return graph;
}

export function monoBuffer(context: AudioContext, samples: Float32Array<ArrayBuffer>): AudioBuffer {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  return buffer;
}
