import { afterCombatLog, afterRoundResult, arenaAudioScreen, firstStep } from './post-battle';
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
  it('plays the battle scene until the round result shows, and keeps it under a Combat Log opened from the battle', () => {
    expect(arenaAudioScreen('RUN', undefined, false)).toBe('BATTLE');
    expect(arenaAudioScreen('RUN', 'ROUND_RESULT', false)).toBe('BATTLE');
    expect(arenaAudioScreen('RUN', 'COMBAT_LOG', false)).toBe('BATTLE');
    expect(arenaAudioScreen('SHARED', 'COMBAT_LOG', false)).toBe('BATTLE');
    expect(arenaAudioScreen('SHARED', 'DONE', false)).toBe('BATTLE');
  });
  it('keeps the result scene under a Combat Log opened from the round result', () => {
    expect(arenaAudioScreen('RUN', 'ROUND_RESULT', true)).toBe('ROUND_RESULT');
    expect(arenaAudioScreen('RUN', 'COMBAT_LOG', true)).toBe('ROUND_RESULT');
  });
  it('is back in the Shop scene once a run leaves the round result', () => {
    expect(arenaAudioScreen('RUN', 'CRAFT_OVERLAY', false)).toBe('SHOP');
    expect(arenaAudioScreen('RUN', 'DONE', false)).toBe('SHOP');
  });
});
