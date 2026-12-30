import type { BattleOutcome, BattleReplay } from '../api/battle-replay';
import { MAX_HEARTS, TROPHY_GOAL } from '../api/contract-limits';
import type { RunState } from '../api/run-state';
export type TrophySlot = 'FULL' | 'EMPTY';
export type HeartSlot = 'FULL' | 'BROKEN';
export interface TallyRows {
  readonly trophySlots: readonly TrophySlot[];
  readonly trophyExtra: number | undefined;
  readonly heartSlots: readonly HeartSlot[];
}
export interface Tally {
  readonly before: number;
  readonly after: number;
}
export interface RemainingHp {
  readonly left: number;
  readonly right: number;
}
export interface RoundResultView {
  readonly outcome: BattleOutcome;
  readonly trophies: Tally;
  readonly hearts: Tally;
  readonly remainingHp: RemainingHp;
  readonly incomeGold: number | undefined;
}
export type RoundResultRead =
  | { readonly kind: 'READING' }
  | { readonly kind: 'FAILED' }
  | { readonly kind: 'READY'; readonly view: RoundResultView };
export function tallyRows(trophies: number, hearts: number): TallyRows {
  return {
    trophySlots: Array.from({ length: TROPHY_GOAL }, (_, slot) =>
      slot < trophies ? 'FULL' : 'EMPTY',
    ),
    trophyExtra: trophies > TROPHY_GOAL ? trophies - TROPHY_GOAL : undefined,
    heartSlots: Array.from({ length: MAX_HEARTS }, (_, slot) =>
      slot < hearts ? 'FULL' : 'BROKEN',
    ),
  };
}
function roundIncome(run: RunState): number | undefined {
  switch (run.phase) {
    case 'SHOP':
    case 'SUBCLASS_SELECT': {
      const { base, interest, streak } = run.economy.lastIncome;
      return base + interest + streak;
    }
    case 'VICTORY_CHOICE':
    case 'ENDED':
      return undefined;
  }
}
export function roundResultView(
  replay: Pick<BattleReplay, 'outcome' | 'trophyDelta' | 'heartsRemaining' | 'ended'>,
  run: RunState,
): RoundResultView {
  const heartsAfter = replay.heartsRemaining;
  return {
    outcome: replay.outcome,
    trophies: { before: run.trophies - replay.trophyDelta, after: run.trophies },
    hearts: {
      before: replay.outcome === 'LOSS' ? heartsAfter + 1 : heartsAfter,
      after: heartsAfter,
    },
    remainingHp: { left: replay.ended.leftFinal.hp, right: replay.ended.rightFinal.hp },
    incomeGold: roundIncome(run),
  };
}
