package dev.meowmeta.engine.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.Tick;
import org.junit.jupiter.api.Test;

class HeroStateTest {
    @Test
    void gdd4_blockAbsorbsDamageBeforeHpAndIsConsumed() {
        HeroState hero = hero(50);
        hero.statuses().add(StatusType.BLOCK, 5);

        assertThat(hero.takeDamage(7)).isEqualTo(new HeroState.DamageTaken(5, 2, true));
        assertThat(hero.statuses().stacks(StatusType.BLOCK)).isZero();
        assertThat(hero.hp()).isEqualTo(new Hp(48));
    }

    @Test
    void gdd4_piercingDamageIgnoresBlockAndFloorsHpAtZero() {
        HeroState hero = hero(3);
        hero.statuses().add(StatusType.BLOCK, 10);

        assertThat(hero.takePiercingDamage(5)).isEqualTo(3);
        assertThat(hero.statuses().stacks(StatusType.BLOCK)).isEqualTo(10);
        assertThat(hero.hp()).isEqualTo(new Hp(0));
    }

    @Test
    void gdd4_healingIsCappedAtMaxHp() {
        HeroState hero = hero(20);
        hero.takePiercingDamage(2);

        assertThat(hero.heal(5)).isEqualTo(2);
        assertThat(hero.hp()).isEqualTo(new Hp(20));
    }

    @Test
    void gdd4_burnReducesHealingByThirtyPermillePerStackRoundedDownBeforeTheMaxHpCap() {
        HeroState hero = hero(100);
        hero.takePiercingDamage(50);
        hero.statuses().add(StatusType.BURN, 10);

        assertThat(hero.heal(9)).isEqualTo(6);
        assertThat(hero.hp()).isEqualTo(new Hp(56));
    }

    @Test
    void gdd4_thirtyFourBurnStacksReduceHealingToZero() {
        HeroState hero = hero(100);
        hero.takePiercingDamage(50);
        hero.statuses().add(StatusType.BURN, 34);

        assertThat(hero.heal(999)).isZero();
        assertThat(hero.hp()).isEqualTo(new Hp(50));
    }

    @Test
    void d1_aHeroAtZeroHpHealsNothing() {
        HeroState hero = hero(10);
        hero.takePiercingDamage(10);

        assertThat(hero.heal(5)).isZero();
        assertThat(hero.hp()).isEqualTo(new Hp(0));
    }

    @Test
    void gdd4_hasteDoesNotChangeStaminaRegeneration() {
        HeroState hero = hero(10);
        hero.pay(new MilliStamina(1_000));
        hero.statuses().add(StatusType.HASTE, 20);

        hero.regenerateStamina(new Tick(1));

        assertThat(hero.milliStamina()).isEqualTo(new MilliStamina(4_000 + 100));
    }

    @Test
    void gdd4_coldDoesNotChangeStaminaRegeneration() {
        HeroState hero = hero(10);
        hero.pay(new MilliStamina(1_000));
        hero.statuses().add(StatusType.COLD, 20);

        hero.regenerateStamina(new Tick(1));

        assertThat(hero.milliStamina()).isEqualTo(new MilliStamina(4_000 + 100));
    }

    @Test
    void gdd63_staminaActionIsCappedAtFiveThousandAndReportsWhatWasAdded() {
        HeroState hero = hero(10);
        hero.pay(new MilliStamina(300));
        assertThat(hero.addStamina(new MilliStamina(800))).isEqualTo(new MilliStamina(300));
        assertThat(hero.milliStamina()).isEqualTo(new MilliStamina(5_000));
        assertThat(hero.addStamina(new MilliStamina(800))).isEqualTo(new MilliStamina(0));
    }

    @Test
    void gdd63_drainEnemyStaminaRemovesAtMostWhatTheHeroHas() {
        HeroState hero = hero(10);
        hero.pay(new MilliStamina(4_700));
        assertThat(hero.drainStamina(new MilliStamina(400))).isEqualTo(new MilliStamina(300));
        assertThat(hero.milliStamina()).isEqualTo(new MilliStamina(0));
    }

    static HeroState hero(int maxHp) {
        return new HeroState(new Hp(maxHp));
    }
}
