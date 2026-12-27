package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.server.catalog.GameCatalog;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
class RoundProgressionTest {
    private static final EconomyRule ECONOMY = GameCatalog.load(Path.of("../../catalog")).catalog().rules().economy();
    private static final Round LAST_ROUND = new Round(18);
    private static final int GOLD = 7;
    @ParameterizedTest
    @EnumSource(BattleOutcome.class)
    void t4_gdd1_1_stm1_aStandardRunFinishingRound18WithHeartsLeftAndUnderTenTrophiesEndsInGameOver(BattleOutcome outcome) {
        Run run = standardRun(LAST_ROUND, 5, 5, GOLD);
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome, ECONOMY);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.GAME_OVER, 5 - outcome.heartsLost(), 5 + outcome.trophiesWon());
    }
    @Test
    void t4_gdd1_1_stm1_reachingTenTrophiesInRound18IsStillVictory() {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(standardRun(LAST_ROUND, 5, 9, GOLD), BattleOutcome.WIN, ECONOMY);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.VICTORY, 5, 10);
    }
    @Test
    void t0b_stm1_aDrawInRound17StillOpensRound18WithItsRoundIncome() {
        Run next = nextRound(standardRun(new Round(17), 5, 9, GOLD), BattleOutcome.DRAW);
        assertThat(next.round()).isEqualTo(LAST_ROUND);
        assertThat(next.status()).isEqualTo(RunStatus.IN_PROGRESS);
        assertThat(next.phase()).isEqualTo(RunPhase.SHOP);
        assertThat(next.gold()).isEqualTo(GOLD + 11 + 1);
    }
    @Test
    void t0b_gdd1_2_stm1_round1CreditsBaseSevenOnlyWithNoStreakAndNoFreeRoll() {
        Run fresh = Run.start(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, ECONOMY);
        assertThat(fresh.gold()).isEqualTo(7);
        assertThat(fresh.economy()).isEqualTo(new RunEconomy(0, 0, new RoundIncome(7, 0, 0)));
        assertThat(fresh.freeRolls()).isZero();
        assertThat(fresh.shopRolls()).isZero();
    }
    @ParameterizedTest
    @CsvSource({"2, 8", "3, 9", "4, 10", "5, 11", "6, 11", "7, 11", "8, 11", "9, 11", "10, 11", "11, 11", "12, 11", "13, 11",
        "14, 11", "15, 11", "16, 11", "17, 11", "18, 11"})
    void t0b_gdd1_2_roundIncomeAtZeroGoldIsSixPlusMinRoundFive(int round, int base) {
        Run next = nextRound(standardRun(new Round(round - 1), 5, 0, 0), BattleOutcome.DRAW);
        assertThat(next.round()).isEqualTo(new Round(round));
        assertThat(next.gold()).isEqualTo(base);
        assertThat(next.economy().lastIncome()).isEqualTo(new RoundIncome(base, 0, 0));
    }
    @ParameterizedTest
    @CsvSource({"CHAOS, 14, 2", "CHAOS, 15, 3", "EMO, 40, 3", "RICH, 40, 5"})
    void t0b_gdd1_2_interestIsOnTheGoldHeldWhenTheBattleResultIsRecorded(ClassCode classCode, int held, int interest) {
        Run run = new Run(RunId.random(), new RunSeed(1L), classCode, new Round(3), 5, 0, held, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, Optional.empty());
        Run next = nextRound(run, BattleOutcome.DRAW);
        assertThat(next.economy().lastIncome()).isEqualTo(new RoundIncome(10, interest, 0));
        assertThat(next.gold()).isEqualTo(held + 10 + interest);
    }
    @Test
    void t0b_gdd1_2_twoWinsInARowCreditOneStreakGold() {
        Run next = play(BattleOutcome.WIN, BattleOutcome.WIN);
        assertThat(next.economy().winStreak()).isEqualTo(2);
        assertThat(next.economy().lossStreak()).isZero();
        assertThat(next.economy().lastIncome().streak()).isEqualTo(1);
        assertThat(next.freeRolls()).isZero();
    }
    @Test
    void t0b_gdd1_2_fourWinsInARowCreditTwoStreakGold() {
        Run next = play(BattleOutcome.WIN, BattleOutcome.WIN, BattleOutcome.WIN, BattleOutcome.WIN);
        assertThat(next.economy().winStreak()).isEqualTo(4);
        assertThat(next.economy().lastIncome().streak()).isEqualTo(2);
    }
    @Test
    void t0b_gdd1_2_threeLossesInARowCreditOneStreakGoldAndOneFreeRoll() {
        Run next = play(BattleOutcome.LOSS, BattleOutcome.LOSS, BattleOutcome.LOSS);
        assertThat(next.economy().lossStreak()).isEqualTo(3);
        assertThat(next.economy().winStreak()).isZero();
        assertThat(next.economy().lastIncome().streak()).isEqualTo(1);
        assertThat(next.freeRolls()).isEqualTo(1);
    }
    @Test
    void t0b_gdd1_2_aWinEndsALossStreakAndItsFreeRoll() {
        Run next = play(BattleOutcome.LOSS, BattleOutcome.LOSS, BattleOutcome.LOSS, BattleOutcome.WIN);
        assertThat(next.economy()).extracting(RunEconomy::winStreak, RunEconomy::lossStreak).containsExactly(1, 0);
        assertThat(next.economy().lastIncome().streak()).isZero();
        assertThat(next.freeRolls()).isZero();
    }
    @Test
    void t0b_gdd1_2_aDrawCutsEveryStreakSoTheNextRoundHasNoStreakGold() {
        Run afterWins = play(BattleOutcome.WIN, BattleOutcome.WIN, BattleOutcome.DRAW);
        assertThat(afterWins.economy()).extracting(RunEconomy::winStreak, RunEconomy::lossStreak).containsExactly(0, 0);
        assertThat(afterWins.economy().lastIncome().streak()).isZero();
        Run afterLosses = play(BattleOutcome.LOSS, BattleOutcome.LOSS, BattleOutcome.LOSS, BattleOutcome.DRAW);
        assertThat(afterLosses.economy()).extracting(RunEconomy::winStreak, RunEconomy::lossStreak).containsExactly(0, 0);
        assertThat(afterLosses.economy().lastIncome().streak()).isZero();
        assertThat(afterLosses.freeRolls()).isZero();
    }
    @Test
    void t0b_gdd2_5_enteringARoundResetsTheRollCountForSubSeedK() {
        Run rolled = standardRun(new Round(4), 5, 0, GOLD).afterRoll(2).afterRoll(2);
        assertThat(rolled.shopRolls()).isEqualTo(2);
        assertThat(nextRound(rolled, BattleOutcome.WIN).shopRolls()).isZero();
    }
    @Test
    void t0b_gdd1_2_aRunThatEndsStillRecordsItsStreakButCreditsNoIncome() {
        Run run = standardRun(LAST_ROUND, 1, 3, GOLD);
        Run ended = RoundProgression.afterBattle(run, BattleOutcome.LOSS, ECONOMY).run();
        assertThat(ended.economy().lossStreak()).isEqualTo(1);
        assertThat(ended.economy().lastIncome()).isEqualTo(run.economy().lastIncome());
        assertThat(ended.gold()).isEqualTo(GOLD);
    }
    private static Run play(BattleOutcome... outcomes) {
        Run run = Run.start(RunId.random(), new RunSeed(1L), ClassCode.TECH, ECONOMY);
        for (BattleOutcome outcome : outcomes) {
            run = nextRound(run, outcome);
        }
        return run;
    }
    private static Run nextRound(Run run, BattleOutcome outcome) {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome, ECONOMY);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.NextRound.class);
        return result.run();
    }
    private static Run standardRun(Round round, int hearts, int trophies, int gold) {
        return new Run(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, round, hearts, trophies, gold, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, Optional.empty());
    }
    private static void assertEnded(Run ended, RunStatus status, int hearts, int trophies) {
        assertThat(ended.status()).isEqualTo(status);
        assertThat(ended.phase()).isEqualTo(RunPhase.ENDED);
        assertThat(ended.round()).isEqualTo(LAST_ROUND);
        assertThat(ended.hearts()).isEqualTo(hearts);
        assertThat(ended.trophies()).isEqualTo(trophies);
        assertThat(ended.gold()).isEqualTo(GOLD);
    }
}
