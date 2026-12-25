package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
class RoundProgressionTest {
    private static final Round LAST_ROUND = new Round(18);
    private static final int GOLD = 7;
    @ParameterizedTest
    @EnumSource(BattleOutcome.class)
    void t4_gdd1_1_stm1_aStandardRunFinishingRound18WithHeartsLeftAndUnderTenTrophiesEndsInGameOver(BattleOutcome outcome) {
        Run run = standardRun(LAST_ROUND, 5, 5);
        RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.GAME_OVER, 5 - outcome.heartsLost(), 5 + outcome.trophiesWon());
    }
    @Test
    void t4_gdd1_1_stm1_reachingTenTrophiesInRound18IsStillVictory() {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(standardRun(LAST_ROUND, 5, 9), BattleOutcome.WIN);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.RunEnded.class);
        assertEnded(result.run(), RunStatus.VICTORY, 5, 10);
    }
    @Test
    void t4_stm1_aDrawInRound17StillOpensRound18WithItsRoundGold() {
        RoundProgression.RoundResult result = RoundProgression.afterBattle(standardRun(new Round(17), 5, 9), BattleOutcome.DRAW);
        assertThat(result).isInstanceOf(RoundProgression.RoundResult.NextRound.class);
        Run next = result.run();
        assertThat(next.round()).isEqualTo(LAST_ROUND);
        assertThat(next.status()).isEqualTo(RunStatus.IN_PROGRESS);
        assertThat(next.phase()).isEqualTo(RunPhase.SHOP);
        assertThat(next.gold()).isEqualTo(GOLD + 16);
    }
    private static Run standardRun(Round round, int hearts, int trophies) {
        return new Run(RunId.random(), new RunSeed(1L), ClassCode.CHAOS, round, hearts, trophies, GOLD, RunStatus.IN_PROGRESS, RunPhase.SHOP, 2);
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
