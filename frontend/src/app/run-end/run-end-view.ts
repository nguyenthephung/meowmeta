import { MAX_HEARTS, MAX_ROUND, TROPHY_GOAL } from '../api/contract-limits';
import { RUN_END_TEXT } from '../i18n/strings.vi';
import type { ClassCode } from '../api/contract';
import type { RunState, SubclassOffer } from '../api/run-state';
import type { HeroClassDef } from '../catalog/catalog-parser';
import { spriteSrc, type SpriteSrc } from '../shop/piece-style';
export type RunEnding = Extract<RunState['status'], 'VICTORY' | 'GAME_OVER'>;
export type RunCheck =
  | { readonly kind: 'SHOP' }
  | { readonly kind: 'SUBCLASS_SELECT'; readonly offer: SubclassOffer }
  | { readonly kind: 'VICTORY_CHOICE' }
  | { readonly kind: RunEnding };
export function runCheck(run: RunState): RunCheck {
  switch (run.phase) {
    case 'SHOP':
    case 'VICTORY_CHOICE':
      return { kind: run.phase };
    case 'SUBCLASS_SELECT':
      return { kind: run.phase, offer: run.subclassOffer };
    case 'ENDED':
      if (run.status === 'VICTORY' || run.status === 'GAME_OVER') return { kind: run.status };
      throw new Error(`RunState phase ENDED needs status VICTORY or GAME_OVER, got ${run.status}`);
  }
}
export type RunEndIcon = `assets/ui/icon-${'trophy' | 'heart'}.webp`;
export interface RunEndStat {
  readonly key: 'round' | 'trophies' | 'hearts';
  readonly label: string;
  readonly value: number;
  readonly text: string;
  readonly icon?: RunEndIcon;
}
export interface RunEndView {
  readonly classCode: ClassCode;
  readonly className: string;
  readonly icon: SpriteSrc;
  readonly round: RunEndStat;
  readonly tally: readonly [trophies: RunEndStat, hearts: RunEndStat];
}
export function runEndView(run: RunState, heroClass: HeroClassDef): RunEndView {
  return {
    classCode: run.classCode,
    className: `${heroClass.name.vi} · ${run.classCode}`,
    icon: spriteSrc(run.classCode),
    round: { key: 'round', label: RUN_END_TEXT.round, value: run.round, text: `${run.round}` },
    tally: [
      {
        key: 'trophies',
        label: RUN_END_TEXT.trophies,
        value: run.trophies,
        text: `${run.trophies}/${TROPHY_GOAL}`,
        icon: 'assets/ui/icon-trophy.webp',
      },
      {
        key: 'hearts',
        label: RUN_END_TEXT.hearts,
        value: run.hearts,
        text: `${run.hearts}/${MAX_HEARTS}`,
        icon: 'assets/ui/icon-heart.webp',
      },
    ],
  };
}
export function gameOverReason(run: RunState): string {
  return run.hearts === 0 ? RUN_END_TEXT.outOfHearts : RUN_END_TEXT.outOfRounds(MAX_ROUND);
}
export const VICTORY_REASON = RUN_END_TEXT.trophyGoal(TROPHY_GOAL);
