import type { AudioGraph, Sound } from '../audio-graph';

export type ParamCall =
  | { readonly method: 'cancelScheduledValues'; readonly at: number }
  | {
      readonly method: 'setValueAtTime' | 'linearRampToValueAtTime';
      readonly value: number;
      readonly at: number;
    }
  | {
      readonly method: 'setValueCurveAtTime';
      readonly from: number | undefined;
      readonly to: number | undefined;
      readonly at: number;
      readonly seconds: number;
    };

export class FakeAudioParam {
  readonly calls: ParamCall[] = [];
  constructor(public value: number) {}

  cancelScheduledValues(at: number): this {
    this.calls.push({ method: 'cancelScheduledValues', at });
    return this;
  }

  setValueAtTime(value: number, at: number): this {
    this.calls.push({ method: 'setValueAtTime', value, at });
    return this;
  }

  linearRampToValueAtTime(value: number, at: number): this {
    this.calls.push({ method: 'linearRampToValueAtTime', value, at });
    return this;
  }

  setValueCurveAtTime(curve: Float32Array, at: number, seconds: number): this {
    this.calls.push({
      method: 'setValueCurveAtTime',
      from: curve[0],
      to: curve.at(-1),
      at,
      seconds,
    });
    return this;
  }
}

export class FakeGainNode {
  readonly gain = new FakeAudioParam(1);
  connectedTo: object | undefined;

  connect(destination: object): void {
    this.connectedTo = destination;
  }

  disconnect(): void {
    this.connectedTo = undefined;
  }
}

export class FakeBufferSource {
  buffer: AudioBuffer | null = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  onended: (() => void) | null = null;
  startedAt: number | undefined;
  stoppedAt: number | undefined;
  connectedTo: object | undefined;
  constructor(private readonly context: FakeAudioContext) {}

  connect(destination: object): void {
    this.connectedTo = destination;
  }

  start(when = this.context.currentTime): void {
    this.startedAt = when;
  }

  stop(when = this.context.currentTime): void {
    this.stoppedAt = when;
  }
}

export class FakeAudioContext {
  currentTime = 0;
  readonly sources: FakeBufferSource[] = [];

  createBufferSource(): FakeBufferSource {
    const source = new FakeBufferSource(this);
    this.sources.push(source);
    return source;
  }

  createGain(): FakeGainNode {
    return new FakeGainNode();
  }

  soundingLoops(): FakeBufferSource[] {
    return this.sources.filter(
      ({ loop, startedAt, stoppedAt }) =>
        loop &&
        startedAt !== undefined &&
        startedAt <= this.currentTime &&
        (stoppedAt === undefined || stoppedAt > this.currentTime),
    );
  }
}

function standIn<WebAudio>(fake: object): WebAudio {
  return fake as WebAudio;
}

export interface FakeGraph {
  readonly graph: AudioGraph;
  readonly context: FakeAudioContext;
  readonly music: FakeGainNode;
  readonly musicDuck: FakeGainNode;
}

export function fakeGraph(): FakeGraph {
  const context = new FakeAudioContext();
  const music = new FakeGainNode();
  const musicDuck = new FakeGainNode();
  const graph: AudioGraph = {
    context: standIn(context),
    channels: {
      music: standIn(music),
      sfx: standIn(new FakeGainNode()),
      voice: standIn(new FakeGainNode()),
    },
    musicDuck: standIn(musicDuck),
    noise: standIn({ duration: 1 }),
  };
  return { graph, context, music, musicDuck };
}

export function fakeSound(seconds: number, gain: number): Sound {
  return { buffer: standIn({ duration: seconds }), gain, loop: undefined };
}
