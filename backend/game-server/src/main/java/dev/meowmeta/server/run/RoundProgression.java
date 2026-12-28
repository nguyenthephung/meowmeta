package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.engine.catalog.Rules;
/** STATECHART 1 {@code RoundResult} branches, top to bottom, and the two {@code VictoryChoice} exits. */
public final class RoundProgression {
    public sealed interface RoundResult {
        Run run();
        /** {@code RoundResult -> Shop}: the caller runs {@code SHOP_START} and opens the new Round's shop. */
        record NextRound(Run run) implements RoundResult {
        }
        /** {@code RoundResult -> SubclassSelect}: the new Round's shop stays closed until {@code POST /subclass}. */
        record SubclassSelect(Run run) implements RoundResult {
        }
        /** {@code RoundResult -> VictoryChoice}: same Round, no income, the shop stays as it was at FIGHT. */
        record VictoryChoice(Run run) implements RoundResult {
        }
        record RunEnded(Run run) implements RoundResult {
        }
    }
    private RoundProgression() {
    }
    public static RoundResult afterBattle(Run run, BattleOutcome outcome, Rules rules) {
        if (run.phase() != RunPhase.SHOP) {
            throw new IllegalStateException("only a run in the Shop Phase fights: run " + run.runId() + " is in " + run.phase());
        }
        Run recorded = recorded(run, outcome);
        return switch (run.status()) {
            case IN_PROGRESS -> standardRound(recorded, rules);
            case SURVIVAL -> survivalRound(recorded, rules.economy());
            case VICTORY, GAME_OVER -> throw new IllegalStateException("an ended run does not fight: run " + run.runId());
        };
    }
    /** {@code VictoryChoice -> Victory} ({@code POST /victory-choice} STOP). */
    public static Run stop(Run run) {
        requireVictoryChoice(run);
        return ended(run, RunStatus.VICTORY);
    }
    /** {@code VictoryChoice -> Survival -> Shop} ({@code POST /victory-choice} SURVIVAL); the caller runs {@code SHOP_START}. */
    public static Run survival(Run run, EconomyRule economy) {
        requireVictoryChoice(run);
        return enterNextRound(run, RunStatus.SURVIVAL, economy);
    }
    private static RoundResult standardRound(Run run, Rules rules) {
        if (run.hearts() == 0) {
            return new RoundResult.RunEnded(ended(run, RunStatus.GAME_OVER));
        }
        if (run.trophies() == Run.VICTORY_TROPHIES) {
            return run.round().isLast()
                    ? new RoundResult.RunEnded(ended(run, RunStatus.VICTORY))
                    : new RoundResult.VictoryChoice(run.inPhase(RunPhase.VICTORY_CHOICE));
        }
        if (run.round().isLast()) {
            return new RoundResult.RunEnded(ended(run, RunStatus.GAME_OVER));
        }
        Run next = enterNextRound(run, RunStatus.IN_PROGRESS, rules.economy());
        if (next.round().value() == rules.subclassPickRound() && next.subclass().isEmpty()) {
            return new RoundResult.SubclassSelect(next.inPhase(RunPhase.SUBCLASS_SELECT));
        }
        return new RoundResult.NextRound(next);
    }
    /** N2: Survival ends in VICTORY after Round 18 or at 0 hearts. */
    private static RoundResult survivalRound(Run run, EconomyRule economy) {
        if (run.hearts() == 0 || run.round().isLast()) {
            return new RoundResult.RunEnded(ended(run, RunStatus.VICTORY));
        }
        return new RoundResult.NextRound(enterNextRound(run, RunStatus.SURVIVAL, economy));
    }
    private static Run recorded(Run run, BattleOutcome outcome) {
        return new Run(run.runId(), run.seed(), run.classCode(), run.round(), run.hearts() - outcome.heartsLost(),
                run.trophies() + outcome.trophiesWon(), run.gold(), run.status(), run.phase(), run.economy().after(outcome), run.shopRolls(),
                run.freeRolls(), run.lastBot(), run.subclass());
    }
    /** GDD 1.2: {@code round += 1} with the round income on the gold held now, in phase SHOP before {@code SHOP_START}. */
    private static Run enterNextRound(Run run, RunStatus status, EconomyRule economy) {
        Round next = run.round().next();
        RunEconomy streaks = run.economy();
        RoundIncome income = new RoundIncome(
                economy.baseGold(next.value()), economy.interestGold(run.classCode(), run.gold()), economy.streakGold(streaks.streak()));
        return new Run(run.runId(), run.seed(), run.classCode(), next, run.hearts(), run.trophies(), run.gold() + income.total(), status,
                RunPhase.SHOP, streaks.credited(income), 0, economy.freeRolls(streaks.lossStreak()), run.lastBot(), run.subclass());
    }
    private static Run ended(Run run, RunStatus status) {
        return new Run(run.runId(), run.seed(), run.classCode(), run.round(), run.hearts(), run.trophies(), run.gold(), status, RunPhase.ENDED,
                run.economy(), run.shopRolls(), run.freeRolls(), run.lastBot(), run.subclass());
    }
    private static void requireVictoryChoice(Run run) {
        if (run.phase() != RunPhase.VICTORY_CHOICE) {
            throw new IllegalStateException("run " + run.runId() + " is in " + run.phase() + ", not VICTORY_CHOICE");
        }
    }
}
