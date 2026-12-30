import type { AudioScreen } from '../../audio/audio-scene';
export type PostBattleStep = 'ROUND_RESULT' | 'COMBAT_LOG' | 'CRAFT_OVERLAY' | 'DONE';
export type SessionKind = 'RUN' | 'SHARED';
export function firstStep(kind: SessionKind): PostBattleStep {
  return kind === 'RUN' ? 'ROUND_RESULT' : 'COMBAT_LOG';
}
export function afterCombatLog(kind: SessionKind): PostBattleStep {
  return kind === 'RUN' ? 'ROUND_RESULT' : 'DONE';
}
export function afterRoundResult(craftedCount: number): PostBattleStep {
  return craftedCount > 0 ? 'CRAFT_OVERLAY' : 'DONE';
}
export function arenaAudioScreen(
  kind: SessionKind,
  step: PostBattleStep | undefined,
  resultShown: boolean,
): AudioScreen {
  if (resultShown) return 'ROUND_RESULT';
  const backInShop = kind === 'RUN' && (step === 'CRAFT_OVERLAY' || step === 'DONE');
  return backInShop ? 'SHOP' : 'BATTLE';
}
