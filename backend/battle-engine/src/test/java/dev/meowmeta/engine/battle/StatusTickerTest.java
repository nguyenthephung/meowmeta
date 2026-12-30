package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.HeroStateTest.hero;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class StatusTickerTest {
    private static final Tick BURN_ONLY_TICK = new Tick(15);
    private static final Tick POISON_AND_REGEN_TICK = new Tick(20);
    private static final Tick ALL_PERIODS_TICK = new Tick(60);

    @Test
    void gdd4_burnHitsBlockThenHpEveryFifteenTicksAndThenLosesOneStack() {
        HeroState hero = hero(50);
        hero.statuses().add(StatusType.BURN, 3);
        hero.statuses().add(StatusType.BLOCK, 1);

        assertThat(tick(BURN_ONLY_TICK, Side.LEFT, hero)).containsExactly(
                new StatusTicked(BURN_ONLY_TICK, Side.LEFT, PeriodicStatus.BURN, 3, 1, 2, 0),
                new StatusChanged(BURN_ONLY_TICK, Side.LEFT, StatusType.BURN, -1, 2, Optional.empty()));
        assertThat(hero.hp()).isEqualTo(new Hp(48));
        assertThat(hero.statuses().stacks(StatusType.BURN)).isEqualTo(2);
        assertThat(hero.statuses().stacks(StatusType.BLOCK)).isZero();
    }

    @Test
    void gdd4_poisonPiercesBlockEveryTwentyTicksAndKeepsItsStacks() {
        HeroState hero = hero(50);
        hero.statuses().add(StatusType.POISON, 2);
        hero.statuses().add(StatusType.BLOCK, 5);

        assertThat(tick(POISON_AND_REGEN_TICK, Side.RIGHT, hero)).containsExactly(
                new StatusTicked(POISON_AND_REGEN_TICK, Side.RIGHT, PeriodicStatus.POISON, 2, 0, 2, 0));
        assertThat(hero.hp()).isEqualTo(new Hp(48));
        assertThat(hero.statuses().stacks(StatusType.POISON)).isEqualTo(2);
        assertThat(hero.statuses().stacks(StatusType.BLOCK)).isEqualTo(5);
    }

    @Test
    void gdd4_regenHealsItsStacksEveryTwentyTicksUpToMaxHpAndKeepsItsStacks() {
        HeroState hero = hero(50);
        hero.takePiercingDamage(3);
        hero.statuses().add(StatusType.REGEN, 4);

        assertThat(tick(POISON_AND_REGEN_TICK, Side.LEFT, hero)).containsExactly(
                new StatusTicked(POISON_AND_REGEN_TICK, Side.LEFT, PeriodicStatus.REGEN, 4, 0, 0, 3));
        assertThat(hero.hp()).isEqualTo(new Hp(50));
        assertThat(hero.statuses().stacks(StatusType.REGEN)).isEqualTo(4);
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 14, 16, 19, 21, 30, 50})
    void gdd61_statusesOnlyTickOnTheirPeriod(int tick) {
        HeroState hero = hero(50);
        hero.takePiercingDamage(10);
        hero.statuses().add(StatusType.POISON, 1);
        hero.statuses().add(StatusType.REGEN, 1);

        assertThat(tick(new Tick(tick), Side.LEFT, hero)).isEmpty();
    }

    @Test
    void gdd61_noStacksMeansNoTick() {
        assertThat(tick(ALL_PERIODS_TICK, Side.LEFT, hero(50))).isEmpty();
    }

    @Test
    void d1_sharedTickSixtyRunsBurnThenPoisonThenRegenAndRegenSeesTheDecayedBurn() {
        HeroState hero = hero(100);
        hero.takePiercingDamage(50);
        hero.statuses().add(StatusType.BURN, 2);
        hero.statuses().add(StatusType.POISON, 3);
        hero.statuses().add(StatusType.REGEN, 4);

        assertThat(tick(ALL_PERIODS_TICK, Side.LEFT, hero)).containsExactly(
                new StatusTicked(ALL_PERIODS_TICK, Side.LEFT, PeriodicStatus.BURN, 2, 0, 2, 0),
                new StatusChanged(ALL_PERIODS_TICK, Side.LEFT, StatusType.BURN, -1, 1, Optional.empty()),
                new StatusTicked(ALL_PERIODS_TICK, Side.LEFT, PeriodicStatus.POISON, 3, 0, 3, 0),
                new StatusTicked(ALL_PERIODS_TICK, Side.LEFT, PeriodicStatus.REGEN, 4, 0, 0, 3));
        assertThat(hero.hp()).isEqualTo(new Hp(48));
    }

    @Test
    void d1_regenIsSkippedWithoutAnEventWhenTheSameTickPoisonDropsTheHeroToZero() {
        HeroState hero = hero(10);
        hero.takePiercingDamage(8);
        hero.statuses().add(StatusType.POISON, 5);
        hero.statuses().add(StatusType.REGEN, 4);

        assertThat(tick(POISON_AND_REGEN_TICK, Side.LEFT, hero)).containsExactly(
                new StatusTicked(POISON_AND_REGEN_TICK, Side.LEFT, PeriodicStatus.POISON, 5, 0, 2, 0));
        assertThat(hero.hp()).isEqualTo(new Hp(0));
    }

    private static List<BattleEvent> tick(Tick tick, Side side, HeroState hero) {
        List<BattleEvent> events = new ArrayList<>();
        StatusTicker.tick(tick, side, hero, status -> Optional.empty(), events, () -> {
        }, () -> {
        });
        return events;
    }
}
