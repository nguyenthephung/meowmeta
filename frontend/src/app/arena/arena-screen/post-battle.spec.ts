import { afterCombatLog, afterRoundResult, firstStep } from './post-battle';
describe('post-battle steps (STATECHART 5)', () => {
  it('opens the round result after a run battle and the Combat Log after a shared replay', () => {
    expect(firstStep('RUN')).toBe('ROUND_RESULT');
    expect(firstStep('SHARED')).toBe('COMBAT_LOG');
  });
  it('returns from the Combat Log to the round result of a run, and stays on a shared replay', () => {
    expect(afterCombatLog('RUN')).toBe('ROUND_RESULT');
    expect(afterCombatLog('SHARED')).toBe('DONE');
  });
  it('goes on from the round result to the craft overlay only when something was crafted', () => {
    expect(afterRoundResult(1)).toBe('CRAFT_OVERLAY');
    expect(afterRoundResult(0)).toBe('DONE');
  });
});
