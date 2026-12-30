package dev.meowmeta.engine.catalog;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
class EconomyRuleTest {
    static final EconomyRule GDD = new EconomyRule(
            new EconomyRule.RoundGold(6, 5),
            new EconomyRule.Interest(5, 3, Map.of(ClassCode.RICH, 5)),
            List.of(new EconomyRule.StreakTier(2, 1), new EconomyRule.StreakTier(4, 2)),
            new EconomyRule.FreeRoll(3));
    @ParameterizedTest
    @CsvSource({"1, 7", "2, 8", "3, 9", "4, 10", "5, 11", "6, 11", "12, 11", "18, 11"})
    void gdd1_2_baseIsSixPlusMinRoundFive(int round, int base) {
        assertThat(GDD.baseGold(round)).isEqualTo(base);
    }
    @ParameterizedTest
    @CsvSource({"CHAOS, 0, 0", "CHAOS, 4, 0", "CHAOS, 14, 2", "CHAOS, 15, 3", "TECH, 40, 3", "RICH, 40, 5", "RICH, 24, 4"})
    void gdd1_2_interestIsOneGoldPerFiveHeldCappedAtThreeOrFiveForRich(ClassCode classCode, int held, int interest) {
        assertThat(GDD.interestGold(classCode, held)).isEqualTo(interest);
    }
    @ParameterizedTest
    @CsvSource({"0, 0", "1, 0", "2, 1", "3, 1", "4, 2", "9, 2"})
    void gdd1_2_streakOfTwoToThreeGivesOneAndFourOrMoreGivesTwo(int streak, int gold) {
        assertThat(GDD.streakGold(streak)).isEqualTo(gold);
    }
    @ParameterizedTest
    @CsvSource({"0, 0", "2, 0", "3, 1", "7, 1"})
    void gdd1_2_aLossStreakOfThreeOrMoreGrantsOneFreeRoll(int lossStreak, int freeRolls) {
        assertThat(GDD.freeRolls(lossStreak)).isEqualTo(freeRolls);
    }
    @Test
    void rulesSchema_streakGoldMinStreakMustStrictlyIncrease() {
        assertThatThrownBy(() -> new EconomyRule(GDD.roundGold(), GDD.interest(),
                List.of(new EconomyRule.StreakTier(4, 2), new EconomyRule.StreakTier(4, 3)), GDD.freeRoll()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("minStreak");
    }
}
