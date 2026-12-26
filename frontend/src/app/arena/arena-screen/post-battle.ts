/** Where an ended replay stands in STATECHART section 5: `READ_RUN` means leaving for the next RunState. */
export type PostBattleStep = 'COMBAT_LOG' | 'CRAFT_OVERLAY' | 'READ_RUN';

/** The step after closing `step`: the Combat Log leads to the craft overlay only when something was crafted. */
export function afterClose(
  step: Exclude<PostBattleStep, 'READ_RUN'>,
  craftedCount: number,
): PostBattleStep {
  return step === 'COMBAT_LOG' && craftedCount > 0 ? 'CRAFT_OVERLAY' : 'READ_RUN';
}
