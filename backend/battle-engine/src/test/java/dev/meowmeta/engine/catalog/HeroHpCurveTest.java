package dev.meowmeta.engine.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.meowmeta.engine.event.Hp;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HeroHpCurveTest {
    private static final HeroHpCurve PHASE_65 = new HeroHpCurve(90, 4, 12, 30);

    @ParameterizedTest
    @CsvSource({"1, 90", "2, 102", "5, 138", "8, 228", "10, 288", "15, 438", "18, 528"})
    void gdd1_1_twoSlopeMaxHpAppliesEarlySlopeThenLateSlope(int round, int expected) {
        assertThat(PHASE_65.maxHp(round)).isEqualTo(new Hp(expected));
    }

    @Test
    void gdd1_1_roundsStartAtOne() {
        assertThatThrownBy(() -> PHASE_65.maxHp(0)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rulesSchema_baseMustBePositiveAndSlopesAndEarlyRoundsInBounds() {
        assertThatThrownBy(() -> new HeroHpCurve(0, 4, 12, 30)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new HeroHpCurve(90, -1, 12, 30)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new HeroHpCurve(90, 18, 12, 30)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new HeroHpCurve(90, 4, -1, 30)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new HeroHpCurve(90, 4, 12, -1)).isInstanceOf(IllegalArgumentException.class);
    }
}
