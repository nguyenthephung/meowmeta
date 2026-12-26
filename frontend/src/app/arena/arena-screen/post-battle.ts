export type PostBattleStep = 'COMBAT_LOG' | 'CRAFT_OVERLAY' | 'LEAVE_FOR_NEXT_RUN';

export function afterClose(
  step: Exclude<PostBattleStep, 'LEAVE_FOR_NEXT_RUN'>,
  craftedCount: number,
): PostBattleStep {
  return step === 'COMBAT_LOG' && craftedCount > 0 ? 'CRAFT_OVERLAY' : 'LEAVE_FOR_NEXT_RUN';
}
