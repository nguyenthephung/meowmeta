import { MAX_ROUND, TROPHY_GOAL } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import { COMMON_TEXT } from '../../i18n/strings.vi';

export interface TrophySlot {
  readonly text: string;
  readonly label: string;
}

export function trophySlot(run: RunState): TrophySlot {
  if (run.status === 'SURVIVAL') {
    const text = `Survival ${run.round}/${MAX_ROUND}`;
    return { text, label: text };
  }
  const text = `${run.trophies}/${TROPHY_GOAL}`;
  return { text, label: COMMON_TEXT.trophies(text) };
}
