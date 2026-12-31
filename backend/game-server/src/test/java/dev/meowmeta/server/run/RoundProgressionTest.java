package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.server.catalog.GameCatalog;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
class RoundProgressionTest {
    private static final Rules RULES = GameCatalog.load(Path.of("../../catalog")).catalog().rules();
    private static final Round LAST_ROUND = new Round(18);
    private static final int GOLD = 7;
    @ParameterizedTest
    @EnumSource(BattleOutcome.class)
    void t4_gdd1_1_stm1_aStandardRunFinishingRound18WithHeartsLeftAndUnderTenTrophiesEndsInGameOver(BattleOutcome outcome) {
        Run run = standardRun(LAST_ROUND, 5, 5, GOLD);
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.GAME_OVER, 5 - outcome.heartsLost(), 5 + outcome.trophiesWon());
    }
    @Test
    void t4_gdd1_1_stm1_reachingTenTrophiesInRound18IsStillVictory() {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(standardRun(LAST_ROUND, 5, 9, GOLD), BattleOutcome.WIN, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.VICTORY, 5, 10);
    }
    @Test
    void t0b_stm1_aDrawInRound17StillOpensRound18WithItsRoundIncome() {
        Run next = nextRound(standardRun(new Round(17), 5, 9, GOLD), BattleOutcome.DRAW);
        assertThat(next.round()).isEqualTo(LAST_ROUND);
        assertThat(next.status()).isEqualTo(RunStatus.IN_PROGRESS);
        assertThat(next.phase()).isEqualTo(RunPhase.SHOP);
        assertThat(next.gold()).isEqualTo(GOLD + 10);
    }
    @Test
    void t0b_gdd1_2_stm1_round1CreditsBaseSevenOnlyWithNoStreakAndNoFreeRoll() {
        Run fresh = Run.start(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, RULES.economy());
        assertThat(fresh.gold()).isEqualTo(7);
        assertThat(fresh.economy()).isEqualTo(new RunEconomy(0, 0, new RoundIncome(7, 0, 0)));
        assertThat(fresh.freeRolls()).isZero();
        assertThat(fresh.shopRolls()).isZero();
        assertThat(fresh.paidShopRolls()).isZero();
    }
    @ParameterizedTest
    @CsvSource({"2, 8", "3, 9", "4, 10", "5, 10", "6, 10", "7, 10", "8, 10", "9, 10", "10, 10", "11, 10", "12, 10", "13, 10",
        "14, 10", "15, 10", "16, 10", "17, 10", "18, 10"})
    void phase65_gdd1_2_roundIncomeAtZeroGoldIsSixPlusMinRoundFour(int round, int base) {
        Run next = nextRound(standardRun(new Round(round - 1), 5, 0, 0).withSubclass(new SubclassCode("DRIFT_KING")), BattleOutcome.DRAW);
        assertThat(next.round()).isEqualTo(new Round(round));
        assertThat(next.gold()).isEqualTo(base);
        assertThat(next.economy().lastIncome()).isEqualTo(new RoundIncome(base, 0, 0));
    }
    @ParameterizedTest
    @CsvSource({
        "CHAOS, 14, 0",
        "CHAOS, 30, 0",
        "EMO, 40, 0",
        "TECH, 50, 0",
        "RICH, 9, 0",
        "RICH, 10, 1",
        "RICH, 24, 2",
        "RICH, 30, 3",
        "RICH, 50, 3"
    })
    void phase65_1a_onlyRichEarnsInterestOnTheGoldHeldWhenTheBattleResultIsRecorded(ClassCode classCode, int held, int interest) {
        Run run = new Run(RunId.random(), new RunSeed(1L), classCode, new Round(3), 5, 0, held, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, 0, Optional.empty(), Optional.empty());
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
    void phase65_5a_enteringARoundResetsBothShopRollsAndPaidShopRolls() {
        Run withFreeAndPaid = new Run(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, new Round(4), 5, 0, 20,
                RunStatus.IN_PROGRESS, RunPhase.SHOP, RunEconomy.START, 0, 0, 1, Optional.empty(), Optional.empty())
                .afterRoll(RULES.economy())
                .afterRoll(RULES.economy())
                .afterRoll(RULES.economy());
        assertThat(withFreeAndPaid.shopRolls()).isEqualTo(3);
        assertThat(withFreeAndPaid.paidShopRolls()).isEqualTo(2);
        assertThat(withFreeAndPaid.gold()).isEqualTo(20 - 2 - 3);
        Run next = RoundProgression.afterBattle(withFreeAndPaid, BattleOutcome.WIN, RULES).run();
        assertThat(next.shopRolls()).isZero();
        assertThat(next.paidShopRolls()).isZero();
        assertThat(next.paidRollCost(RULES.economy())).isEqualTo(2);
    }
    @Test
    void t0b_gdd1_2_aRunThatEndsStillRecordsItsStreakButCreditsNoIncome() {
        Run run = standardRun(LAST_ROUND, 1, 3, GOLD);
        Run ended = RoundProgression.afterBattle(run, BattleOutcome.LOSS, RULES).run();
        assertThat(ended.economy().lossStreak()).isEqualTo(1);
        assertThat(ended.economy().lastIncome()).isEqualTo(run.economy().lastIncome());
        assertThat(ended.gold()).isEqualTo(GOLD);
    }
    @Test
    void t3_gdd1_2_stm1_enteringRoundFiveWithoutASubclassOpensTheSubclassPickAfterTheRoundIncome() {
        Run rich = new Run(RunId.random(), new RunSeed(1L), ClassCode.RICH, new Round(4), 5, 2, 24, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, 0, Optional.empty(), Optional.empty());
        RoundProgression.RoundResult result = RoundProgression.afterBattle(rich, BattleOutcome.WIN, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.SubclassSelect.class);
        Run picking = result.run();
        assertThat(picking.round()).isEqualTo(new Round(5));
        assertThat(picking.phase()).isEqualTo(RunPhase.SUBCLASS_SELECT);
        assertThat(picking.status()).isEqualTo(RunStatus.IN_PROGRESS);
        assertThat(picking.economy().lastIncome()).isEqualTo(new RoundIncome(10, 2, 0));
        assertThat(picking.gold()).isEqualTo(24 + 10 + 2);
        assertThat(picking.subclass()).isEmpty();
    }
    @Test
    void t3_gdd1_2_stm1_aRunThatAlreadyHasASubclassEntersRoundFiveStraightInTheShop() {
        Run withSubclass = standardRun(new Round(4), 5, 2, GOLD).withSubclass(new SubclassCode("DRIFT_KING"));
        assertThat(nextRound(withSubclass, BattleOutcome.WIN).phase()).isEqualTo(RunPhase.SHOP);
    }
    @ParameterizedTest
    @CsvSource({"1", "3", "5", "6", "9"})
    void t3_gdd1_2_stm1_noOtherRoundOpensTheSubclassPick(int round) {
        assertThat(nextRound(standardRun(new Round(round), 5, 0, GOLD), BattleOutcome.DRAW).phase()).isEqualTo(RunPhase.SHOP);
    }
    @ParameterizedTest
    @CsvSource({"10", "12", "17"})
    void t3_gdd1_1_stm1_tenTrophiesBeforeRound18OpenTheVictoryChoiceInTheSameRoundWithoutIncome(int round) {
        Run run = standardRun(new Round(round), 3, 9, GOLD);
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, BattleOutcome.WIN, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.VictoryChoice.class);
        Run choosing = result.run();
        assertThat(choosing.round()).isEqualTo(new Round(round));
        assertThat(choosing.phase()).isEqualTo(RunPhase.VICTORY_CHOICE);
        assertThat(choosing.status()).isEqualTo(RunStatus.IN_PROGRESS);
        assertThat(choosing.trophies()).isEqualTo(10);
        assertThat(choosing.hearts()).isEqualTo(3);
        assertThat(choosing.gold()).isEqualTo(GOLD);
        assertThat(choosing.economy().winStreak()).isEqualTo(1);
        assertThat(choosing.economy().lastIncome()).isEqualTo(run.economy().lastIncome());
    }
    @Test
    void t3_gdd1_1_victoryChoiceStopEndsTheRunInVictory() {
        Run stopped = RoundProgression.stop(victoryChoice(12, 4));
        assertThat(stopped.status()).isEqualTo(RunStatus.VICTORY);
        assertThat(stopped.phase()).isEqualTo(RunPhase.ENDED);
        assertThat(stopped.round()).isEqualTo(new Round(12));
        assertThat(stopped.gold()).isEqualTo(GOLD);
    }
    @Test
    void t3_gdd1_1_gdd1_2_victoryChoiceSurvivalEntersTheNextRoundWithItsRoundIncome() {
        Run survival = RoundProgression.survival(victoryChoice(12, 4), RULES.economy());
        assertThat(survival.status()).isEqualTo(RunStatus.SURVIVAL);
        assertThat(survival.phase()).isEqualTo(RunPhase.SHOP);
        assertThat(survival.round()).isEqualTo(new Round(13));
        assertThat(survival.trophies()).isEqualTo(10);
        assertThat(survival.hearts()).isEqualTo(4);
        assertThat(survival.economy().lastIncome()).isEqualTo(new RoundIncome(10, 0, 0));
        assertThat(survival.gold()).isEqualTo(GOLD + 10);
        assertThat(survival.shopRolls()).isZero();
        assertThat(survival.paidShopRolls()).isZero();
    }
    @Test
    void t3_gdd1_1_aSurvivalWinKeepsCountingTrophiesPastTenAndOpensTheNextSurvivalRound() {
        Run survival = RoundProgression.survival(victoryChoice(12, 4), RULES.economy());
        Run next = nextRound(survival, BattleOutcome.WIN);
        assertThat(next.status()).isEqualTo(RunStatus.SURVIVAL);
        assertThat(next.round()).isEqualTo(new Round(14));
        assertThat(next.trophies()).isEqualTo(11);
    }
    @ParameterizedTest
    @EnumSource(BattleOutcome.class)
    void t3_n2_survivalRound18EndsInVictoryWhateverTheOutcome(BattleOutcome outcome) {
        Run survival = RoundProgression.survival(victoryChoice(17, 1), RULES.economy());
        RoundProgression.RoundResult result = RoundProgression.afterBattle(survival, outcome, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertThat(result.run().status()).isEqualTo(RunStatus.VICTORY);
        assertThat(result.run().phase()).isEqualTo(RunPhase.ENDED);
        assertThat(result.run().round()).isEqualTo(LAST_ROUND);
    }
    @Test
    void t3_n2_losingTheLastHeartInSurvivalEndsInVictory() {
        Run survival = RoundProgression.survival(victoryChoice(11, 1), RULES.economy());
        RoundProgression.RoundResult result = RoundProgression.afterBattle(survival, BattleOutcome.LOSS, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertThat(result.run().status()).isEqualTo(RunStatus.VICTORY);
        assertThat(result.run().hearts()).isZero();
        assertThat(result.run().round()).isEqualTo(new Round(12));
    }
    private static Run victoryChoice(int round, int hearts) {
        return RoundProgression.afterBattle(standardRun(new Round(round), hearts, 9, GOLD), BattleOutcome.WIN, RULES).run();
    }
    private static Run play(BattleOutcome... outcomes) {
        Run run = Run.start(RunId.random(), new RunSeed(1L), ClassCode.TECH, RULES.economy()).withSubclass(new SubclassCode("OVERCLOCKER"));
        for (BattleOutcome outcome : outcomes) {
            run = nextRound(run, outcome);
        }
        return run;
    }
    private static Run nextRound(Run run, BattleOutcome outcome) {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome, RULES);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.NextRound.class);
        return result.run();
    }
    private static Run standardRun(Round round, int hearts, int trophies, int gold) {
        return new Run(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, round, hearts, trophies, gold, RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START, 0, 0, 0, Optional.empty(), Optional.empty());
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
