import type { AudioGraph, Sound } from './audio-graph';
import type { LoopCueId } from './audio-manifest';
import { CROSSFADE_MS, DUCK, equalPowerCurve } from './audio-scene';

const CROSSFADE_SECONDS = CROSSFADE_MS / 1000;
const DUCK_ATTACK_SECONDS = DUCK.attackMs / 1000;
const DUCK_RELEASE_SECONDS = DUCK.releaseMs / 1000;
const UNDUCKED = 1;

interface Voice {
  readonly source: AudioBufferSourceNode;
  readonly fade: GainNode;
}

interface Loop extends Voice {
  readonly cueId: LoopCueId;
  readonly startsAt: number;
}

interface Stinger extends Voice {
  readonly endsAt: number;
}

export interface LoopRequest {
  readonly cueId: LoopCueId;
  readonly sound: Sound;
  readonly notBefore: number;
}

export class MusicDeck {
  private loop: Loop | undefined;
  private fadingOut: Loop | undefined;
  private stinger: Stinger | undefined;
  private duckedUntil = 0;
  constructor(private readonly graph: AudioGraph) {}

  loopCue(): LoopCueId | undefined {
    return this.loop?.cueId;
  }

  crossfadeTo(next: LoopRequest | undefined): void {
    const now = this.graph.context.currentTime;
    this.fadingOut?.source.stop();
    this.fadingOut = undefined;
    const previous = this.loop;
    this.loop = undefined;
    if (previous !== undefined && previous.startsAt > now) {
      previous.source.stop();
    } else if (previous !== undefined) {
      this.fadeOut(previous, now);
      this.fadingOut = previous;
    }
    if (next !== undefined) this.loop = this.startLoop(next, Math.max(now, next.notBefore));
  }

  playStinger(sound: Sound): number {
    this.fadeStinger();
    const { context, channels } = this.graph;
    const now = context.currentTime;
    const voice = this.voice(sound, channels.music);
    voice.fade.gain.value = sound.gain;
    voice.source.start(now);
    const stinger: Stinger = { ...voice, endsAt: now + sound.buffer.duration };
    this.stinger = stinger;
    return stinger.endsAt;
  }

  fadeStinger(): void {
    const stinger = this.stinger;
    const now = this.graph.context.currentTime;
    this.stinger = undefined;
    if (stinger !== undefined && stinger.endsAt > now) this.fadeOut(stinger, now);
  }

  duckFor(holdMs: number): void {
    const { gain } = this.graph.musicDuck;
    const now = this.graph.context.currentTime;
    const releaseAt = now + holdMs / 1000;
    this.holdDuckAt(now);
    gain.linearRampToValueAtTime(DUCK.level, now + DUCK_ATTACK_SECONDS);
    gain.setValueAtTime(DUCK.level, releaseAt);
    gain.linearRampToValueAtTime(UNDUCKED, releaseAt + DUCK_RELEASE_SECONDS);
    this.duckedUntil = releaseAt + DUCK_RELEASE_SECONDS;
  }

  releaseDuck(): void {
    const now = this.graph.context.currentTime;
    if (now >= this.duckedUntil) return;
    this.holdDuckAt(now);
    this.graph.musicDuck.gain.linearRampToValueAtTime(UNDUCKED, now + DUCK_RELEASE_SECONDS);
    this.duckedUntil = now + DUCK_RELEASE_SECONDS;
  }

  private holdDuckAt(now: number): void {
    const { gain } = this.graph.musicDuck;
    const held = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(held, now);
  }

  private startLoop({ cueId, sound }: LoopRequest, startsAt: number): Loop {
    const voice = this.voice(sound, this.graph.musicDuck);
    voice.source.loop = true;
    if (sound.loop !== undefined) {
      voice.source.loopStart = sound.loop.startSeconds;
      voice.source.loopEnd = sound.loop.endSeconds;
    }
    voice.fade.gain.value = 0;
    voice.fade.gain.setValueCurveAtTime(
      equalPowerCurve('IN', sound.gain),
      startsAt,
      CROSSFADE_SECONDS,
    );
    voice.source.start(startsAt);
    return { ...voice, cueId, startsAt };
  }

  private voice({ buffer }: Sound, into: AudioNode): Voice {
    const { context } = this.graph;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const fade = context.createGain();
    source.connect(fade);
    fade.connect(into);
    source.onended = () => fade.disconnect();
    return { source, fade };
  }

  private fadeOut({ source, fade }: Voice, now: number): void {
    const from = fade.gain.value;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setValueCurveAtTime(equalPowerCurve('OUT', from), now, CROSSFADE_SECONDS);
    source.stop(now + CROSSFADE_SECONDS);
  }
}
