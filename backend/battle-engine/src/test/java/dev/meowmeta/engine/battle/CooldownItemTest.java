package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.summary.ItemCombatStats;
import org.junit.jupiter.api.Test;

class CooldownItemTest {
    @Test
    void d1_firingKeepsTheCooldownRemainderInsteadOfResettingToZero() {
        CooldownItem duster = CooldownItem.of(placed("duster01", "ELECTRIC_FEATHER_DUSTER", 0, 0), 0).orElseThrow();

        duster.advance(new Permille(25_000));
        duster.fire();

        assertThat(duster.progress()).isEqualTo(new Millis(2_500 - 1_200));
        assertThat(duster.isReady()).isTrue();
    }

    @Test
    void gdd61_outOfStaminaDropsProgressByFiveHundredWithoutCountingATrigger() {
        CooldownItem spear = CooldownItem.of(placed("spear001", "PIXEL_PIG_SPEAR", 0, 0), 0).orElseThrow();
        for (int tick = 1; tick <= 24; tick++) {
            spear.advance(new Permille(1_000));
        }

        spear.backOffForStamina();

        assertThat(spear.progress()).isEqualTo(new Millis(2_400 - 500));
        assertThat(spear.isReady()).isFalse();
        assertThat(spear.triggers()).isZero();
    }

    @Test
    void itemsWithoutACooldownAreNotCooldownItems() {
        assertThat(CooldownItem.of(placed("helmet01", "MOTORBIKE_HELMET", 0, 0), 0)).isEmpty();
        assertThat(CooldownItem.of(placed("piggy001", "PIGGY_BANK", 0, 0), 0)).isEmpty();
    }

    @Test
    void gdd61_itemsWithACooldownButNoDamageStillFire() {
        assertThat(CooldownItem.of(placed("chili001", "BIRD_EYE_CHILI", 0, 0), 0)).isPresent();
        assertThat(CooldownItem.of(placed("beluga01", "BELUGA", 0, 0), 0)).isPresent();
    }

    @Test
    void gdd62_targetSideIsTheEnemyWhenAnyTriggeredActionTargetsTheEnemy() {
        assertThat(targetsEnemy("EL_GATO")).isTrue();
        assertThat(targetsEnemy("BIRD_EYE_CHILI")).isTrue();
        assertThat(targetsEnemy("HUH_CAT")).isTrue();
        assertThat(targetsEnemy("ELECTRIC_FEATHER_DUSTER")).isTrue();
        assertThat(targetsEnemy("BELUGA")).isFalse();
        assertThat(targetsEnemy("DRIED_FISH")).isFalse();
        assertThat(targetsEnemy("BUBBLE_MILK_TEA")).isFalse();
    }

    @Test
    void gdd62_ownUnconditionalCooldownActionsRunInCatalogOrder() {
        CooldownItem chili = CooldownItem.of(placed("chili001", "BIRD_EYE_CHILI", 0, 0), 0).orElseThrow();
        CooldownItem duster = CooldownItem.of(placed("duster01", "FEATHER_DUSTER", 0, 0), 0).orElseThrow();

        assertThat(chili.actions()).containsExactly(
                new Action.ApplyStatus(StatusType.BURN, 2), new Action.GainStatus(StatusType.HASTE, 1));
        assertThat(duster.actions()).singleElement().isInstanceOf(Action.Damage.class);
    }

    @Test
    void gdd62_itemStatsCreditHpLostVampirismHealedAndGainedBlock() {
        PlacedItem placed = placed("elgato01", "EL_GATO", 0, 0);
        CooldownItem elGato = CooldownItem.of(placed, 0).orElseThrow();
        elGato.advance(new Permille(21_000));
        elGato.fire();
        elGato.recordStrike(new AttackResolved(new Tick(21), Side.LEFT, placed.id(), 8, false, false, false, 3, 5, 2, 4));
        elGato.recordBlockGained(6);

        assertThat(elGato.stats()).isEqualTo(new ItemCombatStats(placed.id(), placed.code(), 1, 5, 6, 2));
    }

    private static boolean targetsEnemy(String code) {
        return CooldownItem.of(placed("item0001", code, 0, 0), 0).orElseThrow().targetsEnemy();
    }
}
