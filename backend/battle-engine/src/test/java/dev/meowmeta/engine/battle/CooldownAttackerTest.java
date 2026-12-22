package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import org.junit.jupiter.api.Test;

class CooldownAttackerTest {
    @Test
    void d1_firingKeepsTheCooldownRemainderInsteadOfResettingToZero() {
        CooldownAttacker duster = CooldownAttacker.attacker(placed("duster01", "ELECTRIC_FEATHER_DUSTER", 0, 0), 0).orElseThrow();

        duster.advance(new Permille(25_000));
        duster.fire();

        assertThat(duster.progress()).isEqualTo(new Millis(2_500 - 1_200));
        assertThat(duster.isReady()).isTrue();
    }

    @Test
    void gdd61_outOfStaminaDropsProgressByFiveHundredWithoutCountingATrigger() {
        CooldownAttacker spear = CooldownAttacker.attacker(placed("spear001", "PIXEL_PIG_SPEAR", 0, 0), 0).orElseThrow();
        for (int tick = 1; tick <= 24; tick++) {
            spear.advance(new Permille(1_000));
        }

        spear.backOffForStamina();

        assertThat(spear.progress()).isEqualTo(new Millis(2_400 - 500));
        assertThat(spear.isReady()).isFalse();
        assertThat(spear.triggers()).isZero();
    }

    @Test
    void itemsWithoutAnOwnCooldownDamageActionAreNotAttackers() {
        assertThat(CooldownAttacker.attacker(placed("chili001", "BIRD_EYE_CHILI", 0, 0), 0)).isEmpty();
        assertThat(CooldownAttacker.attacker(placed("helmet01", "MOTORBIKE_HELMET", 0, 0), 0)).isEmpty();
    }
}
