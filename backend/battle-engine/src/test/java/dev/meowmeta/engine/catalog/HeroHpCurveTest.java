package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.meowmeta.engine.event.Hp;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HeroHpCurveTest {
    @ParameterizedTest
    @CsvSource({"1, 35", "5, 83", "10, 143", "18, 239"})
    void gdd1_1_maxHpIsBasePlusRoundMinusOneTimesPerRound(int round, int expected) {
        assertThat(new HeroHpCurve(35, 12).maxHp(round)).isEqualTo(new Hp(expected));
    }

    @Test
    void gdd1_1_roundsStartAtOne() {
        assertThatThrownBy(() -> new HeroHpCurve(35, 12).maxHp(0)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rulesSchema_baseMustBePositiveAndPerRoundNonNegative() {
        assertThatThrownBy(() -> new HeroHpCurve(0, 12)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new HeroHpCurve(35, -1)).isInstanceOf(IllegalArgumentException.class);
    }
}
