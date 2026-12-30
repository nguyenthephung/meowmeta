export const FIGHT_COUNTDOWN_MS = 3000;
export const SECOND_MS = 1000;

export type FightPhase =
  | { readonly kind: 'IDLE' }
  | { readonly kind: 'COUNTING'; readonly remainingMs: number }
  | { readonly kind: 'FIGHTING' };

export function countdownSeconds(remainingMs: number): number {
  return Math.ceil(remainingMs / SECOND_MS);
}

export function fightPhase(remainingMs: number | undefined, inBattle: boolean): FightPhase {
  if (remainingMs !== undefined) return { kind: 'COUNTING', remainingMs };
  return inBattle ? { kind: 'FIGHTING' } : { kind: 'IDLE' };
}
