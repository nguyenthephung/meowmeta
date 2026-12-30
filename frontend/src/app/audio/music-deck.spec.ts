import { CROSSFADE_MS, DUCK } from './audio-scene';
import { MusicDeck } from './music-deck';
import { fakeGraph, fakeSound } from './testing/fake-audio-context';

const CROSSFADE_SECONDS = CROSSFADE_MS / 1000;
const RELEASE_SECONDS = DUCK.releaseMs / 1000;
const TALK_MS = 2400;
const LEVEL = 0.75;

function deck() {
  const fake = fakeGraph();
  return { ...fake, deck: new MusicDeck(fake.graph) };
}

describe('MusicDeck ducking', () => {
  it('releases a duck to 1.0 in 300ms from the level it holds when the Shop is left mid-duck', () => {
    const { deck: music, context, musicDuck } = deck();
    music.duckFor(TALK_MS);
    context.currentTime = 1;
    musicDuck.gain.value = DUCK.level;
    musicDuck.gain.calls.length = 0;
    music.releaseDuck();
    expect(musicDuck.gain.calls).toEqual([
      { method: 'cancelScheduledValues', at: 1 },
      { method: 'setValueAtTime', value: DUCK.level, at: 1 },
      { method: 'linearRampToValueAtTime', value: 1, at: 1 + RELEASE_SECONDS },
    ]);
  });

  it('schedules nothing when the Shop is left with no duck running', () => {
    const { deck: music, context, musicDuck } = deck();
    music.releaseDuck();
    expect(musicDuck.gain.calls).toEqual([]);
    music.duckFor(TALK_MS);
    context.currentTime = TALK_MS / 1000 + RELEASE_SECONDS;
    musicDuck.gain.calls.length = 0;
    music.releaseDuck();
    expect(musicDuck.gain.calls).toEqual([]);
  });

  it('schedules nothing more once a duck was released', () => {
    const { deck: music, context, musicDuck } = deck();
    music.duckFor(TALK_MS);
    context.currentTime = 1;
    music.releaseDuck();
    context.currentTime = 1 + RELEASE_SECONDS;
    musicDuck.gain.calls.length = 0;
    music.releaseDuck();
    expect(musicDuck.gain.calls).toEqual([]);
  });
});

describe('MusicDeck stinger', () => {
  it('plays a stinger on the music channel, past musicDuck, and returns when it ends', () => {
    const { deck: music, context, music: channel } = deck();
    context.currentTime = 2;
    expect(music.playStinger(fakeSound(0.6, LEVEL))).toBe(2 + 0.6);
    const [stinger] = context.sources;
    expect(stinger).toMatchObject({ startedAt: 2, stoppedAt: undefined, loop: false });
    expect(stinger?.connectedTo).toMatchObject({ connectedTo: channel });
  });

  it('fades a stinger still playing to 0 in 800ms and stops it at the end of the fade', () => {
    const { deck: music, context } = deck();
    music.playStinger(fakeSound(0.6, LEVEL));
    const [stinger] = context.sources;
    const fade = stinger?.connectedTo;
    context.currentTime = 0.2;
    music.fadeStinger();
    expect(fade).toMatchObject({
      gain: {
        calls: [
          { method: 'cancelScheduledValues', at: 0.2 },
          {
            method: 'setValueCurveAtTime',
            from: LEVEL,
            to: 0,
            at: 0.2,
            seconds: CROSSFADE_SECONDS,
          },
        ],
      },
    });
    expect(stinger?.stoppedAt).toBe(0.2 + CROSSFADE_SECONDS);
  });

  it('leaves a stinger that already ended alone, and fades a stinger only once', () => {
    const { deck: music, context } = deck();
    music.playStinger(fakeSound(0.6, LEVEL));
    context.currentTime = 0.6;
    music.fadeStinger();
    expect(context.sources[0]?.stoppedAt).toBeUndefined();
    music.playStinger(fakeSound(0.6, LEVEL));
    context.currentTime = 0.7;
    music.fadeStinger();
    context.currentTime = 0.8;
    music.fadeStinger();
    expect(context.sources[1]?.stoppedAt).toBe(0.7 + CROSSFADE_SECONDS);
  });
});

describe('MusicDeck crossfade', () => {
  const loop = (cueId: 'music.menu' | 'music.shop' | 'music.battle') => ({
    cueId,
    sound: fakeSound(2, LEVEL),
    notBefore: 0,
  });

  it('fades the old loop out over 800ms while the new one fades in', () => {
    const { deck: music, context, musicDuck } = deck();
    music.crossfadeTo(loop('music.menu'));
    context.currentTime = 5;
    music.crossfadeTo(loop('music.shop'));
    const [menu, shop] = context.sources;
    expect(menu?.stoppedAt).toBe(5 + CROSSFADE_SECONDS);
    expect(shop).toMatchObject({ loop: true, startedAt: 5, stoppedAt: undefined });
    expect(shop?.connectedTo).toMatchObject({
      connectedTo: musicDuck,
      gain: {
        calls: [
          { method: 'setValueCurveAtTime', from: 0, to: LEVEL, at: 5, seconds: CROSSFADE_SECONDS },
        ],
      },
    });
    expect(music.loopCue()).toBe('music.shop');
  });

  it('stops a loop that is still fading out at once when the scene changes again', () => {
    const { deck: music, context } = deck();
    music.crossfadeTo(loop('music.menu'));
    context.currentTime = 5;
    music.crossfadeTo(loop('music.shop'));
    context.currentTime = 5.2;
    music.crossfadeTo(loop('music.battle'));
    const [menu, shop, battle] = context.sources;
    expect(menu?.stoppedAt).toBe(5.2);
    expect(shop?.stoppedAt).toBe(5.2 + CROSSFADE_SECONDS);
    expect(battle?.startedAt).toBe(5.2);
    expect(context.soundingLoops()).toEqual([shop, battle]);
  });

  it('stops a loop still fading out at once when the next scene has no loop', () => {
    const { deck: music, context } = deck();
    music.crossfadeTo(loop('music.shop'));
    context.currentTime = 5;
    music.crossfadeTo(loop('music.battle'));
    context.currentTime = 5.2;
    music.crossfadeTo(undefined);
    const [shop, battle] = context.sources;
    expect(shop?.stoppedAt).toBe(5.2);
    expect(battle?.stoppedAt).toBe(5.2 + CROSSFADE_SECONDS);
    expect(context.soundingLoops()).toEqual([battle]);
    expect(music.loopCue()).toBeUndefined();
  });

  it('stops a loop scheduled after a stinger at once when the scene changes before it starts', () => {
    const { deck: music, context } = deck();
    music.crossfadeTo({ ...loop('music.menu'), notBefore: 3 });
    context.currentTime = 1;
    music.crossfadeTo(loop('music.shop'));
    const [menu, shop] = context.sources;
    expect(menu).toMatchObject({ startedAt: 3, stoppedAt: 1 });
    expect(context.soundingLoops()).toEqual([shop]);
  });
});
