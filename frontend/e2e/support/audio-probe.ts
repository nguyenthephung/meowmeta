import type { Page } from '@playwright/test';

export type ProbeChannel = 'music' | 'sfx' | 'voice' | 'unnamed' | 'none';
export type ProbeParamMethod =
  | 'setValueCurveAtTime'
  | 'linearRampToValueAtTime'
  | 'setValueAtTime'
  | 'setTargetAtTime'
  | 'cancelScheduledValues';

export interface ProbeStart {
  readonly atMs: number;
  readonly channel: ProbeChannel;
  readonly bufferMs: number | undefined;
  readonly loop: boolean;
  readonly delayMs: number;
  readonly playedMs: number | undefined;
  readonly playbackRate: number | undefined;
  readonly levelGain: number | undefined;
  readonly decoded: boolean;
  readonly lowpassHz: number | undefined;
  readonly frame: number | undefined;
}

export interface ProbeParam {
  readonly atMs: number;
  readonly method: ProbeParamMethod;
  readonly channel: ProbeChannel;
  readonly first: number | undefined;
  readonly last: number | undefined;
  readonly delayMs: number;
  readonly durationMs: number | undefined;
}

export interface AudioProbe {
  readonly contexts: AudioContext[];
  resumes: number;
  decodes: number;
  decodesDone: number;
  firstGestureAtMs: number | undefined;
  runningLoops: number;
  maxRunningLoops: number;
  readonly starts: ProbeStart[];
  readonly params: ProbeParam[];
  channelGains(): Partial<Record<ProbeChannel, number>>;
}

declare global {
  interface Window {
    audioProbe: AudioProbe;
  }
}

/** Runs in the page before any app code. Spies only on Web Audio; the app carries no test hook. */
function installAudioProbe(): void {
  const SETTINGS_KEY = 'meowmeta.audio.v1';
  const NAMES = ['music', 'sfx', 'voice'] as const;
  const DEFAULT_VOLUME = { music: 50, sfx: 80, voice: 80 } as const;
  const GAIN_TOLERANCE = 0.001;
  const edges = new Map<AudioNode, AudioNode[]>();
  const gains: GainNode[] = [];

  const fieldOf = (value: unknown, key: string): unknown =>
    typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

  const master = (): AudioNode | undefined =>
    [...edges].find(([, to]) => to.some((node) => node instanceof DynamicsCompressorNode))?.[0];

  const expectedGains = (): Record<(typeof NAMES)[number], number> => {
    const settings: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    const gainOf = (name: (typeof NAMES)[number]): number => {
      const channel = fieldOf(fieldOf(settings, 'channels'), name);
      const volume = fieldOf(channel, 'volume');
      if (fieldOf(settings, 'masterMuted') === true || fieldOf(channel, 'muted') === true) return 0;
      return (typeof volume === 'number' ? volume : DEFAULT_VOLUME[name]) / 100;
    };
    return { music: gainOf('music'), sfx: gainOf('sfx'), voice: gainOf('voice') };
  };

  const nameOf = (node: GainNode): ProbeChannel => {
    const expected = expectedGains();
    const matches = NAMES.filter(
      (name) => Math.abs(expected[name] - node.gain.value) < GAIN_TOLERANCE,
    );
    return matches.length === 1 && matches[0] !== undefined ? matches[0] : 'unnamed';
  };

  const channelNodes = (): GainNode[] => {
    const out = master();
    return out === undefined ? [] : gains.filter((gain) => edges.get(gain)?.includes(out));
  };

  const channelOf = (node: AudioNode): ProbeChannel => {
    const channels = channelNodes();
    const seen = new Set<AudioNode>();
    const queue: AudioNode[] = [node];
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      if (seen.has(next)) continue;
      seen.add(next);
      const channel = channels.find((candidate) => candidate === next);
      if (channel !== undefined) return nameOf(channel);
      queue.push(...(edges.get(next) ?? []));
    }
    return 'none';
  };
  const lowpassOf = (node: AudioNode): number | undefined => {
    const seen = new Set<AudioNode>();
    const queue: AudioNode[] = [node];
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      if (seen.has(next)) continue;
      seen.add(next);
      if (next instanceof BiquadFilterNode && next.type === 'lowpass') return next.frequency.value;
      queue.push(...(edges.get(next) ?? []));
    }
    return undefined;
  };
  const decodedBuffers = new WeakSet<AudioBuffer>();
  let frame: number | undefined;
  const requestFrame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    requestFrame((timestamp) => {
      frame = timestamp;
      try {
        callback(timestamp);
      } finally {
        frame = undefined;
      }
    });

  const probe: AudioProbe = {
    contexts: [],
    resumes: 0,
    decodes: 0,
    decodesDone: 0,
    firstGestureAtMs: undefined,
    runningLoops: 0,
    maxRunningLoops: 0,
    starts: [],
    params: [],
    channelGains: () =>
      Object.fromEntries(channelNodes().map((node) => [nameOf(node), node.gain.value])),
  };
  window.audioProbe = probe;

  const onGesture = (): void => {
    probe.firstGestureAtMs ??= performance.now();
  };
  document.addEventListener('pointerdown', onGesture, { capture: true });
  document.addEventListener('keydown', onGesture, { capture: true });

  const Native = window.AudioContext;
  window.AudioContext = class extends Native {
    constructor(options?: AudioContextOptions) {
      super(options);
      probe.contexts.push(this);
    }
  };

  const resume = Native.prototype.resume;
  Native.prototype.resume = function (this: AudioContext) {
    probe.resumes += 1;
    return resume.call(this);
  };

  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (
    this: BaseAudioContext,
    ...args: Parameters<BaseAudioContext['decodeAudioData']>
  ) {
    probe.decodes += 1;
    return decode.apply(this, args).then((buffer) => {
      decodedBuffers.add(buffer);
      probe.decodesDone += 1;
      return buffer;
    });
  };

  const createGain = BaseAudioContext.prototype.createGain;
  BaseAudioContext.prototype.createGain = function (this: BaseAudioContext) {
    const gain = createGain.call(this);
    gains.push(gain);
    return gain;
  };

  const connect = AudioNode.prototype.connect;
  Object.defineProperty(AudioNode.prototype, 'connect', {
    configurable: true,
    writable: true,
    value: function (this: AudioNode, ...args: Parameters<AudioNode['connect']>) {
      const [destination] = args;
      if (destination instanceof AudioNode) {
        edges.set(this, [...(edges.get(this) ?? []), destination]);
      }
      return connect.apply(this, args);
    },
  });

  const recordStart = (
    source: AudioScheduledSourceNode,
    when: number | undefined,
    playedSeconds: number | undefined,
  ): void => {
    const buffered = source instanceof AudioBufferSourceNode ? source : undefined;
    const channel = channelOf(source);
    const loop = buffered?.loop ?? false;
    probe.starts.push({
      atMs: performance.now(),
      channel,
      bufferMs: buffered?.buffer == null ? undefined : Math.round(buffered.buffer.duration * 1000),
      loop,
      delayMs: Math.round(Math.max(0, (when ?? 0) - source.context.currentTime) * 1000),
      playedMs: playedSeconds === undefined ? undefined : Math.round(playedSeconds * 1000),
      playbackRate: buffered?.playbackRate.value,
      levelGain: edges.get(source)?.find((node): node is GainNode => node instanceof GainNode)?.gain
        .value,
      decoded: buffered?.buffer != null && decodedBuffers.has(buffered.buffer),
      lowpassHz: lowpassOf(source),
      frame,
    });
    if (!loop) return;
    probe.runningLoops += 1;
    probe.maxRunningLoops = Math.max(probe.maxRunningLoops, probe.runningLoops);
    source.addEventListener('ended', () => (probe.runningLoops -= 1), { once: true });
  };

  for (const Source of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const start = Source.prototype.start;
    Source.prototype.start = function (
      this: AudioScheduledSourceNode,
      ...args: Parameters<AudioBufferSourceNode['start']>
    ) {
      recordStart(this, args[0], args[2]);
      return start.apply(this, args);
    };
  }

  const ownerOf = (param: AudioParam): ProbeChannel => {
    const owner = gains.find((gain) => gain.gain === param);
    return owner === undefined ? 'none' : channelOf(owner);
  };

  const record = (
    param: AudioParam,
    method: ProbeParamMethod,
    shape: Pick<ProbeParam, 'first' | 'last' | 'durationMs'>,
    time: number,
  ): void => {
    const owner = gains.find((gain) => gain.gain === param);
    probe.params.push({
      atMs: performance.now(),
      method,
      channel: ownerOf(param),
      ...shape,
      delayMs: Math.round(Math.max(0, time - (owner?.context.currentTime ?? time)) * 1000),
    });
  };

  const curve = AudioParam.prototype.setValueCurveAtTime;
  AudioParam.prototype.setValueCurveAtTime = function (
    this: AudioParam,
    ...args: Parameters<AudioParam['setValueCurveAtTime']>
  ) {
    const [values, startTime, duration] = args;
    const points = [...values];
    record(
      this,
      'setValueCurveAtTime',
      { first: points[0], last: points.at(-1), durationMs: Math.round(duration * 1000) },
      startTime,
    );
    return curve.apply(this, args);
  };

  const ramp = AudioParam.prototype.linearRampToValueAtTime;
  AudioParam.prototype.linearRampToValueAtTime = function (
    this: AudioParam,
    value: number,
    endTime: number,
  ) {
    record(
      this,
      'linearRampToValueAtTime',
      { first: undefined, last: value, durationMs: undefined },
      endTime,
    );
    return ramp.call(this, value, endTime);
  };

  const setValue = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (
    this: AudioParam,
    value: number,
    startTime: number,
  ) {
    record(this, 'setValueAtTime', { first: value, last: value, durationMs: undefined }, startTime);
    return setValue.call(this, value, startTime);
  };

  const setTarget = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (
    this: AudioParam,
    target: number,
    startTime: number,
    timeConstant: number,
  ) {
    record(
      this,
      'setTargetAtTime',
      { first: undefined, last: target, durationMs: undefined },
      startTime,
    );
    return setTarget.call(this, target, startTime, timeConstant);
  };

  const cancel = AudioParam.prototype.cancelScheduledValues;
  AudioParam.prototype.cancelScheduledValues = function (this: AudioParam, cancelTime: number) {
    record(
      this,
      'cancelScheduledValues',
      { first: undefined, last: undefined, durationMs: undefined },
      cancelTime,
    );
    return cancel.call(this, cancelTime);
  };
}

export async function probeAudio(page: Page): Promise<void> {
  await page.addInitScript(installAudioProbe);
}

export const audioStarts = (page: Page): Promise<ProbeStart[]> =>
  page.evaluate(() => window.audioProbe.starts);

export const audioParams = (page: Page): Promise<ProbeParam[]> =>
  page.evaluate(() => window.audioProbe.params);

export const audioContextStates = (page: Page): Promise<AudioContextState[]> =>
  page.evaluate(() => window.audioProbe.contexts.map(({ state }) => state));

export const channelGains = (page: Page): Promise<Partial<Record<ProbeChannel, number>>> =>
  page.evaluate(() => window.audioProbe.channelGains());
