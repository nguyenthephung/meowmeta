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
            new EconomyRule.RoundGold(6, 4),
            new EconomyRule.Interest(10, 0, Map.of(ClassCode.RICH, 3)),
            List.of(new EconomyRule.StreakTier(2, 1), new EconomyRule.StreakTier(4, 2)),
            new EconomyRule.FreeRoll(3),
            new EconomyRule.RollCost(2, 1, 6));
    @ParameterizedTest
    @CsvSource({"1, 7", "2, 8", "3, 9", "4, 10", "5, 10", "6, 10", "12, 10", "18, 10"})
    void gdd1_2_baseIsSixPlusMinRoundFour(int round, int base) {
        assertThat(GDD.baseGold(round)).isEqualTo(base);
    }
    @ParameterizedTest
    @CsvSource({
        "CHAOS, 0, 0",
        "CHAOS, 10, 0",
        "EMO, 30, 0",
        "TECH, 50, 0",
        "RICH, 0, 0",
        "RICH, 9, 0",
        "RICH, 10, 1",
        "RICH, 19, 1",
        "RICH, 20, 2",
        "RICH, 29, 2",
        "RICH, 30, 3",
        "RICH, 40, 3",
        "RICH, 90, 3"
    })
    void gdd1_2_1a_onlyRichEarnsInterestAtOneGoldPerTenHeldCappedAtThree(ClassCode classCode, int held, int interest) {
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
    @ParameterizedTest
    @CsvSource({"0, 2", "1, 3", "2, 4", "3, 5", "4, 6", "5, 6", "12, 6"})
    void gdd2_5_5a_paidRollCostEscalatesFromTwoByOneUpToCapSix(int paidShopRolls, int cost) {
        assertThat(GDD.rollCost(paidShopRolls)).isEqualTo(cost);
    }
    @Test
    void gdd2_5_5a_negativePaidShopRollsAndCapBelowBaseAreRejected() {
        assertThatThrownBy(() -> GDD.rollCost(-1)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new EconomyRule.RollCost(4, 1, 3)).isInstanceOf(IllegalArgumentException.class);
    }
    @Test
    void rulesSchema_streakGoldMinStreakMustStrictlyIncrease() {
        assertThatThrownBy(() -> new EconomyRule(GDD.roundGold(), GDD.interest(),
                List.of(new EconomyRule.StreakTier(4, 2), new EconomyRule.StreakTier(4, 3)), GDD.freeRoll(), GDD.rollCost()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("minStreak");
    }
}
