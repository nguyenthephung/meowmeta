import { parseBattleReplay, type BattleReplay } from '../app/api/battle-replay';
import chaosVsRich from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/chaos-vs-rich.json';
import overclockerVsImmortalHat from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/overclocker-vs-immortal-hat.json';
import emoVsTech from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/emo-vs-tech.json';
import richVsEmo from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/rich-vs-emo.json';
import techVsChaos from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/tech-vs-chaos.json';
import zeroDayVsSupremeGigachad from '../../../backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/zero-day-vs-supreme-gigachad.json';

export const GOLDEN_EVENTS = {
  'chaos-vs-rich': chaosVsRich,
  'emo-vs-tech': emoVsTech,
  'rich-vs-emo': richVsEmo,
  'tech-vs-chaos': techVsChaos,
};
export const END_GAME_GOLDEN_EVENTS = {
  'overclocker-vs-immortal-hat': overclockerVsImmortalHat,
  'zero-day-vs-supreme-gigachad': zeroDayVsSupremeGigachad,
};
const EVERY_GOLDEN = { ...GOLDEN_EVENTS, ...END_GAME_GOLDEN_EVENTS };
export type GoldenName = keyof typeof EVERY_GOLDEN;

export const REPLAY_RUN_ID = '7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47';

function publicFields(events: readonly object[]) {
  const ended = events.at(-1);
  const summary =
    ended !== undefined && 'combatStatsSummary' in ended
      ? ended.combatStatsSummary
      : { left: [], right: [] };
  return {
    battleId: '3c1f8e2a-5b7d-4c9e-8a1b-2d3e4f5a6b7c',
    round: 1,
    seed: '1001',
    opponent: { kind: 'GHOST', classCode: 'RICH', displayName: 'MèoGhost' },
    events,
    summary,
  };
}
export const RUN_ONLY_FIELDS = {
  runId: REPLAY_RUN_ID,
  crafted: [],
  outcome: 'WIN',
  trophyDelta: 1,
  heartsRemaining: 5,
  runStatus: 'IN_PROGRESS',
} as const;
export function replayDocument(events: readonly object[], overrides: object = {}): object {
  return { ...publicFields(events), ...RUN_ONLY_FIELDS, ...overrides };
}
export function goldenReplay(name: GoldenName): BattleReplay {
  return parseBattleReplay(replayDocument(EVERY_GOLDEN[name]));
}
export function publicReplayDocument(events: readonly object[], overrides: object = {}): object {
  return { ...publicFields(events), ...overrides };
}
