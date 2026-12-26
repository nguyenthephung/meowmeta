import { MAX_HEARTS, MAX_ROUND, TROPHY_GOAL } from '../api/contract-limits';
import type { ClassCode } from '../api/contract';
import type { RunState } from '../api/run-state';
import type { HeroClassDef } from '../catalog/catalog-parser';
import { spriteSrc, type SpriteSrc } from '../shop/piece-style';
export type RunEnding = Extract<RunState['status'], 'VICTORY' | 'GAME_OVER'>;
/** The end screen a RunState opens on (STATECHART 5 RunCheck), or `undefined` while the run goes on. */
export function runEnding(run: RunState): RunEnding | undefined {
  if (run.phase !== 'ENDED') return undefined;
  if (run.status === 'VICTORY' || run.status === 'GAME_OVER') return run.status;
  throw new Error(`RunState phase ENDED needs status VICTORY or GAME_OVER, got ${run.status}`);
}
export interface RunEndStat {
  readonly key: 'round' | 'trophies' | 'hearts';
  readonly label: string;
  readonly value: number;
  readonly text: string;
}
export interface RunEndView {
  readonly classCode: ClassCode;
  readonly className: string;
  readonly icon: SpriteSrc;
  readonly stats: readonly RunEndStat[];
}
export function runEndView(run: RunState, heroClass: HeroClassDef): RunEndView {
  return {
    classCode: run.classCode,
    className: `${heroClass.name.vi} · ${run.classCode}`,
    icon: spriteSrc(run.classCode),
    stats: [
      { key: 'round', label: 'Round', value: run.round, text: `${run.round}` },
      {
        key: 'trophies',
        label: 'Cúp',
        value: run.trophies,
        text: `${run.trophies}/${TROPHY_GOAL}`,
      },
      { key: 'hearts', label: 'Tim', value: run.hearts, text: `${run.hearts}/${MAX_HEARTS}` },
    ],
  };
}
export function gameOverReason(run: RunState): string {
  return run.hearts === 0 ? 'Hết Tim' : `Hết Round ${MAX_ROUND}`;
}
export const VICTORY_REASON = `Đủ ${TROPHY_GOAL} Cúp`;
