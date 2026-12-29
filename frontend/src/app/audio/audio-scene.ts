import type { BattleOutcome } from '../api/battle-replay';
import type { LoopCueId, StingerCueId } from './audio-manifest';

export type AudioScreen =
  'CLASS_SELECT' | 'SHOP' | 'BATTLE' | 'ROUND_RESULT' | 'VICTORY' | 'GAME_OVER';
export type AudioScene = 'MENU' | 'SHOP' | 'BATTLE' | 'RESULT';

export const SCENE_OF: Readonly<Record<AudioScreen, AudioScene>> = {
  CLASS_SELECT: 'MENU',
  SHOP: 'SHOP',
  BATTLE: 'BATTLE',
  ROUND_RESULT: 'RESULT',
  VICTORY: 'MENU',
  GAME_OVER: 'MENU',
};

export const SCENE_LOOP: Readonly<Record<AudioScene, LoopCueId | undefined>> = {
  MENU: 'music.menu',
  SHOP: 'music.shop',
  BATTLE: 'music.battle',
  RESULT: undefined,
};

export const CROSSFADE_MS = 800;
export const DUCK = { level: 0.4, attackMs: 150, releaseMs: 300 } as const;
const PLAYED_IN_THIS_PAGE: ReadonlySet<AudioScreen> = new Set(['SHOP', 'BATTLE', 'ROUND_RESULT']);

const END_STINGER: Readonly<Partial<Record<AudioScreen, StingerCueId>>> = {
  VICTORY: 'music.win',
  GAME_OVER: 'music.lose',
};

export function endStinger(
  previous: AudioScreen | undefined,
  next: AudioScreen,
): StingerCueId | undefined {
  return previous !== undefined && PLAYED_IN_THIS_PAGE.has(previous)
    ? END_STINGER[next]
    : undefined;
}

export function roundStinger(outcome: BattleOutcome): StingerCueId | undefined {
  switch (outcome) {
    case 'WIN':
      return 'music.win';
    case 'LOSS':
      return 'music.lose';
    case 'DRAW':
      return undefined;
  }
}

export function stingerEndsWith(from: AudioScene, to: AudioScene): boolean {
  return from !== to && (from === 'RESULT' || from === 'MENU');
}

const CURVE_POINTS = 33;

export function equalPowerCurve(direction: 'IN' | 'OUT', level: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(CURVE_POINTS);
  const last = CURVE_POINTS - 1;
  for (let point = 0; point < CURVE_POINTS; point++) {
    const angle = (point / last) * (Math.PI / 2);
    curve[point] = level * (direction === 'IN' ? Math.sin(angle) : Math.cos(angle));
  }
  curve[last] = direction === 'IN' ? level : 0;
  return curve;
}
