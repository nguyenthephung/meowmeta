package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.EconomyRule;
public final class RoundProgression {
    static final int VICTORY_TROPHIES = 10;
    public sealed interface RoundResult {
        Run run();
        record NextRound(Run run) implements RoundResult {
        }
        record RunEnded(Run run) implements RoundResult {
        }
    }
    private RoundProgression() {
    }
    public static RoundResult afterBattle(Run run, BattleOutcome outcome, EconomyRule economy) {
        return switch (run.status()) {
            case IN_PROGRESS -> standardRound(run, outcome, economy);
            case SURVIVAL -> throw new UnsupportedOperationException("Survival rounds arrive in Phase 5 (STATECHART 1): run " + run.runId());
            case VICTORY, GAME_OVER -> throw new IllegalStateException("an ended run does not fight: run " + run.runId());
        };
    }
    private static RoundResult standardRound(Run run, BattleOutcome outcome, EconomyRule economy) {
        int hearts = run.hearts() - outcome.heartsLost();
        int trophies = run.trophies() + outcome.trophiesWon();
        RunEconomy streaks = run.economy().after(outcome);
        if (hearts == 0) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, streaks, RunStatus.GAME_OVER));
        }
        if (trophies == VICTORY_TROPHIES) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, streaks, RunStatus.VICTORY));
        }
        if (run.round().isLast()) {
            return new RoundResult.RunEnded(ended(run, hearts, trophies, streaks, RunStatus.GAME_OVER));
        }
        Round next = run.round().next();
        RoundIncome income = new RoundIncome(
                economy.baseGold(next.value()), economy.interestGold(run.classCode(), run.gold()), economy.streakGold(streaks.streak()));
        return new RoundResult.NextRound(new Run(run.runId(), run.seed(), run.classCode(), next, hearts, trophies,
                run.gold() + income.total(), RunStatus.IN_PROGRESS, RunPhase.SHOP, streaks.credited(income), 0,
                economy.freeRolls(streaks.lossStreak()), run.lastBot()));
    }
    private static Run ended(Run run, int hearts, int trophies, RunEconomy streaks, RunStatus status) {
        return new Run(run.runId(), run.seed(), run.classCode(), run.round(), hearts, trophies, run.gold(), status, RunPhase.ENDED,
                streaks, run.shopRolls(), run.freeRolls(), run.lastBot());
    }
}
