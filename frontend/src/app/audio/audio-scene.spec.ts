import {
  SCENE_LOOP,
  SCENE_OF,
  endStinger,
  equalPowerCurve,
  roundStinger,
  stingerEndsWith,
  type AudioScreen,
} from './audio-scene';

const SCREENS: readonly AudioScreen[] = [
  'CLASS_SELECT',
  'SHOP',
  'BATTLE',
  'ROUND_RESULT',
  'VICTORY',
  'GAME_OVER',
];

describe('audio scenes (GDD 7.1.1 "BGM theo cảnh")', () => {
  it('loops music.menu on the class screen and both end screens, music.shop, music.battle, and nothing on the round result', () => {
    expect(SCREENS.map((screen) => SCENE_LOOP[SCENE_OF[screen]])).toEqual([
      'music.menu',
      'music.shop',
      'music.battle',
      undefined,
      'music.menu',
      'music.menu',
    ]);
  });
});

describe('stingers', () => {
  it('plays music.win on WIN, music.lose on LOSS and nothing on DRAW', () => {
    expect(roundStinger('WIN')).toBe('music.win');
    expect(roundStinger('LOSS')).toBe('music.lose');
    expect(roundStinger('DRAW')).toBeUndefined();
  });

  it.each(['SHOP', 'BATTLE', 'ROUND_RESULT'] as const)(
    'plays the end stinger when the end screen follows %s in this page',
    (previous) => {
      expect(endStinger(previous, 'VICTORY')).toBe('music.win');
      expect(endStinger(previous, 'GAME_OVER')).toBe('music.lose');
    },
  );

  it('plays no end stinger when the end screen is the first screen or follows the class screen', () => {
    for (const previous of [undefined, 'CLASS_SELECT'] as const) {
      expect(endStinger(previous, 'VICTORY')).toBeUndefined();
      expect(endStinger(previous, 'GAME_OVER')).toBeUndefined();
    }
  });

  it('plays no end stinger on any other screen', () => {
    for (const next of ['CLASS_SELECT', 'SHOP', 'BATTLE', 'ROUND_RESULT'] as const) {
      expect(endStinger('BATTLE', next)).toBeUndefined();
    }
  });

  it('ends with the scene it played in', () => {
    expect(stingerEndsWith('RESULT', 'SHOP')).toBe(true);
    expect(stingerEndsWith('RESULT', 'MENU')).toBe(true);
    expect(stingerEndsWith('MENU', 'SHOP')).toBe(true);
    expect(stingerEndsWith('MENU', 'MENU')).toBe(false);
    expect(stingerEndsWith('BATTLE', 'RESULT')).toBe(false);
    expect(stingerEndsWith('SHOP', 'BATTLE')).toBe(false);
  });
});

describe('equalPowerCurve', () => {
  it('fades in from 0 to the level and out from the level to 0', () => {
    const fadeIn = equalPowerCurve('IN', 0.8);
    const fadeOut = equalPowerCurve('OUT', 0.8);
    expect(fadeIn[0]).toBe(0);
    expect(fadeIn.at(-1)).toBeCloseTo(0.8, 6);
    expect(fadeOut[0]).toBeCloseTo(0.8, 6);
    expect(fadeOut.at(-1)).toBe(0);
  });

  it('keeps the summed power constant through the crossfade', () => {
    const fadeIn = equalPowerCurve('IN', 1);
    const fadeOut = equalPowerCurve('OUT', 1);
    fadeIn.forEach((gain, point) => {
      expect(gain ** 2 + (fadeOut[point] ?? 0) ** 2).toBeCloseTo(1, 5);
    });
  });
});
