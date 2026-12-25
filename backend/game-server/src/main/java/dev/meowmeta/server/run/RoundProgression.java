package dev.meowmeta.server.run;
/** STATECHART 1 {@code RoundResult} before Phase 5, where SubclassSelect, VictoryChoice and Survival are not reachable. */
public final class RoundProgression {
    static final int VICTORY_TROPHIES = 10;
    public sealed interface RoundResult {
        Run run();
        /** {@code round += 1, gold += 10 + min(round, 6)}; the new round's shop opens next and its paid rolls restart at 0. */
        record NextRound(Run run) implements RoundResult {
        }
        /**
         * {@code GAME_OVER} at 0 hearts or after Round 18 under 10 trophies, or {@code VICTORY} at 10 trophies, with phase
         * {@code ENDED}; round and gold stay.
         */
        record RunEnded(Run run) implements RoundResult {
        }
    }
    private RoundProgression() {
    }
    public static RoundResult afterBattle(Run run, BattleOutcome outcome) {
        return switch (run.status()) {
            case IN_PROGRESS -> standardRound(run, outcome);
            case SURVIVAL -> throw new UnsupportedOperationException("Survival rounds arrive in Phase 5 (STATECHART 1): run " + run.runId());
            case VICTORY, GAME_OVER -> throw new IllegalStateException("an ended run does not fight: run " + run.runId());
        };
    }
    private static RoundResult standardRound(Run run, BattleOutcome outcome) {
        int hearts = run.hearts() - outcome.heartsLost();
        int trophies = run.trophies() + outcome.trophiesWon();
        if (hearts == 0) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, RunStatus.GAME_OVER));
        }
        if (trophies == VICTORY_TROPHIES) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, RunStatus.VICTORY));
        }
        if (run.round().isLast()) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, RunStatus.GAME_OVER));
        }
        Round next = run.round().next();
        return new RoundResult.NextRound(new Run(run.runId(), run.seed(), run.classCode(), next, hearts, trophies,
                run.gold() + next.roundGold(), RunStatus.IN_PROGRESS, RunPhase.SHOP, 0));
    }
    private static Run ended(Run run, int hearts, int trophies, RunStatus status) {
        return new Run(run.runId(), run.seed(), run.classCode(), run.round(), hearts, trophies, run.gold(), status, RunPhase.ENDED,
                run.paidRolls());
    }
}
