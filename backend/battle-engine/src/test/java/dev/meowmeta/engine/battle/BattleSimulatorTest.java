package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.RIGHT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.atTick;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.eventsOf;
import static dev.meowmeta.engine.battle.BattleFixtures.fatigueFrom;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleStarted;
import dev.meowmeta.engine.event.BattleWinner;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.HeroFinalState;
import dev.meowmeta.engine.event.HeroInit;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.OutOfStamina;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class BattleSimulatorTest {
    @ParameterizedTest
    @ValueSource(longs = {LEFT_FIRST_SEED, RIGHT_FIRST_SEED})
    void d1_firstRngDrawIsTheCoinTossAndItsWinnerActsFirstInStepThree(long seed) {
        Side expectedFirst = (new SeededRng(seed).next() & 1L) == 0 ? Side.LEFT : Side.RIGHT;
        List<BattleEvent> events = simulate(seed,
                loadout(HUGE_HP, placed("elgatol1", "EL_GATO", 0, 0)),
                loadout(HUGE_HP, placed("elgator1", "EL_GATO", 0, 0)));

        assertThat(eventsOf(BattleStarted.class, events).getFirst().firstSide()).isEqualTo(expectedFirst);
        for (int tick : List.of(21, 42, 63)) {
            assertThat(eventsOf(ItemTriggered.class, atTick(tick, events)))
                    .extracting(ItemTriggered::side)
                    .containsExactly(expectedFirst, expectedFirst.opponent());
        }
    }

    @Test
    void d1_coinTossFixturesCoverBothSides() {
        assertThat(firstSide(LEFT_FIRST_SEED)).isEqualTo(Side.LEFT);
        assertThat(firstSide(RIGHT_FIRST_SEED)).isEqualTo(Side.RIGHT);
    }

    @Test
    void d1_itemsOfOneSideFireByAnchorRowThenColumn() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP,
                        placed("dustera1", "FEATHER_DUSTER", 4, 0),
                        placed("dusterb1", "FEATHER_DUSTER", 0, 2),
                        placed("dusterc1", "FEATHER_DUSTER", 2, 0)),
                empty(HUGE_HP));

        assertThat(eventsOf(ItemTriggered.class, atTick(16, events)))
                .extracting(triggered -> triggered.itemInstanceId().value())
                .containsExactly("dusterc1", "dustera1", "dusterb1");
    }

    @Test
    void d1_itemFiresAtMostOncePerTickOnAFixedCooldownPeriod() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)),
                empty(HUGE_HP));

        assertThat(eventsOf(ItemTriggered.class, events))
                .extracting(triggered -> triggered.tick().value())
                .startsWith(16, 32, 48, 64)
                .doesNotHaveDuplicates();
    }

    @Test
    void gdd61_outOfStaminaReplacesItemTriggeredSpendsNothingAndRetriesAfterFiveHundredMs() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP,
                        placed("spear001", "PIXEL_PIG_SPEAR", 0, 0),
                        placed("spear002", "PIXEL_PIG_SPEAR", 1, 0),
                        placed("spear003", "PIXEL_PIG_SPEAR", 2, 0),
                        placed("spear004", "PIXEL_PIG_SPEAR", 3, 0)),
                empty(HUGE_HP));
        List<BattleEvent> early = events.stream().filter(event -> event.tick().value() <= 34).toList();

        assertThat(early).filteredOn(event -> event instanceof ItemTriggered || event instanceof OutOfStamina)
                .extracting(event -> event.getClass().getSimpleName(), BattleEvent::tick, BattleSimulatorTest::instanceOf)
                .containsExactly(
                        tuple("ItemTriggered", new Tick(24), "spear001"),
                        tuple("ItemTriggered", new Tick(24), "spear002"),
                        tuple("ItemTriggered", new Tick(24), "spear003"),
                        tuple("OutOfStamina", new Tick(24), "spear004"),
                        tuple("OutOfStamina", new Tick(29), "spear004"),
                        tuple("ItemTriggered", new Tick(34), "spear004"));
    }

    @Test
    void gdd62_itemTriggeredReportsStaminaAfterPayingAndOutOfStaminaReportsTheShortfallAtTheCheck() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP,
                        placed("spear001", "PIXEL_PIG_SPEAR", 0, 0),
                        placed("spear002", "PIXEL_PIG_SPEAR", 1, 0),
                        placed("spear003", "PIXEL_PIG_SPEAR", 2, 0),
                        placed("spear004", "PIXEL_PIG_SPEAR", 3, 0)),
                empty(HUGE_HP));
        List<BattleEvent> early = events.stream().filter(event -> event.tick().value() <= 34).toList();

        assertThat(early).filteredOn(event -> event instanceof ItemTriggered || event instanceof OutOfStamina)
                .extracting(BattleEvent::tick, BattleSimulatorTest::instanceOf, BattleSimulatorTest::staminaMilestone)
                .containsExactly(
                        tuple(new Tick(24), "spear001", 3_600),
                        tuple(new Tick(24), "spear002", 2_200),
                        tuple(new Tick(24), "spear003", 800),
                        tuple(new Tick(24), "spear004", 800),
                        tuple(new Tick(29), "spear004", 1_300),
                        tuple(new Tick(34), "spear004", 400));
    }

    @Test
    void gdd62_battleEndedReportsEachHeroAfterStepSixOfTheLastTick() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)),
                empty(1));
        BattleEnded ended = (BattleEnded) events.getLast();

        assertThat(ended.leftFinal()).isEqualTo(new HeroFinalState(new Hp(HUGE_HP), 0, new MilliStamina(4_000)));
        assertThat(ended.rightFinal()).isEqualTo(new HeroFinalState(new Hp(0), 0, new MilliStamina(5_000)));
    }

    @Test
    void gdd61_landedDamageWithoutStatusesIsTheRolledRangeTakenFromHp() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("popcat01", "POP_CAT", 0, 0)),
                empty(HUGE_HP));
        List<AttackResolved> attacks = eventsOf(AttackResolved.class, events);

        assertThat(attacks).isNotEmpty().allSatisfy(attack -> {
            assertThat(attack.isMissed()).isFalse();
            assertThat(attack.isCrit()).isFalse();
            assertThat(attack.rawDamage()).isBetween(3, 5);
            assertThat(attack.blockAbsorbed()).isZero();
            assertThat(attack.hpLost()).isEqualTo(attack.rawDamage());
            assertThat(attack.divineShieldBroken()).isFalse();
            assertThat(attack.vampirismHealed()).isZero();
            assertThat(attack.thornsReflected()).isZero();
        });
        assertThat(eventsOf(ItemTriggered.class, events)).allSatisfy(triggered -> assertThat(triggered.targetSide()).isEqualTo(Side.RIGHT));
    }

    @Test
    void d1_hpFloorsAtZeroAndHpLostCountsOnlyRemovedHp() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)),
                empty(1));

        AttackResolved kill = eventsOf(AttackResolved.class, events).getFirst();
        BattleEnded ended = (BattleEnded) events.getLast();
        assertThat(kill.tick()).isEqualTo(new Tick(21));
        assertThat(kill.rawDamage()).isGreaterThanOrEqualTo(6);
        assertThat(kill.hpLost()).isEqualTo(1);
        assertThat(ended.tick()).isEqualTo(new Tick(21));
        assertThat(ended.winner()).isEqualTo(BattleWinner.LEFT);
        assertThat(ended.combatStatsSummary().left()).extracting(ItemCombatStats::damageDealt).containsExactly(1);
    }

    @Test
    void d1_deathIsCheckedOnlyAtStepSixSoBothHeroesAtZeroInTheSameTickIsDraw() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(1, placed("elgatol1", "EL_GATO", 0, 0)),
                loadout(1, placed("elgator1", "EL_GATO", 0, 0)));

        assertThat(eventsOf(AttackResolved.class, events))
                .extracting(AttackResolved::tick, AttackResolved::side, AttackResolved::hpLost)
                .containsExactly(tuple(new Tick(21), Side.LEFT, 1), tuple(new Tick(21), Side.RIGHT, 1));
        HeroFinalState downAfterPayingElGato = new HeroFinalState(new Hp(0), 0, new MilliStamina(4_000));
        assertThat(events.getLast()).isEqualTo(new BattleEnded(new Tick(21), BattleWinner.DRAW, downAfterPayingElGato, downAfterPayingElGato,
                ((BattleEnded) events.getLast()).combatStatsSummary()));
    }

    @Test
    void d1_bothHeroesDroppingToZeroFromFatigueInTheSameTickIsDrawAndOverkillIsNotCounted() {
        List<BattleEvent> events = simulate(fatigueFrom(180), LEFT_FIRST_SEED, empty(2), empty(2));

        assertThat(eventsOf(FatigueTicked.class, events)).containsExactly(
                new FatigueTicked(new Tick(180), 1, 1),
                new FatigueTicked(new Tick(190), 1, 1));
        BattleEnded ended = (BattleEnded) events.getLast();
        assertThat(ended.tick()).isEqualTo(new Tick(190));
        assertThat(ended.winner()).isEqualTo(BattleWinner.DRAW);
    }

    @Test
    void d1_exactlyOneHeroAtZeroAtStepSixMakesTheOtherSideTheWinner() {
        List<BattleEvent> events = simulate(fatigueFrom(180), RIGHT_FIRST_SEED, empty(1), empty(2));

        BattleEnded ended = (BattleEnded) events.getLast();
        assertThat(ended.tick()).isEqualTo(new Tick(180));
        assertThat(ended.winner()).isEqualTo(BattleWinner.RIGHT);
    }

    @Test
    void d1_reachingTickSixHundredWithBothHeroesAliveIsDraw() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, empty(HUGE_HP), empty(HUGE_HP));

        BattleEnded ended = (BattleEnded) events.getLast();
        assertThat(ended.tick()).isEqualTo(new Tick(EngineLimits.MAX_TICKS));
        assertThat(ended.totalTicks()).isEqualTo(new Tick(EngineLimits.MAX_TICKS));
        assertThat(ended.winner()).isEqualTo(BattleWinner.DRAW);
        assertThat(eventsOf(BattleEnded.class, events)).hasSize(1);
    }

    @Test
    void gdd61_fatigueStartsAtTick180AndGrowsByOneEveryTenTicks() {
        List<BattleEvent> events = simulate(fatigueFrom(180), LEFT_FIRST_SEED, empty(HUGE_HP), empty(HUGE_HP));
        List<FatigueTicked> expected = IntStream.rangeClosed(1, 43)
                .mapToObj(step -> new FatigueTicked(new Tick(170 + 10 * step), step, step))
                .toList();
        assertThat(eventsOf(FatigueTicked.class, events)).containsExactlyElementsOf(expected);
    }
    @Test
    void gdd61_step5_fatigueStartsAtTheCatalogStartTickAndDealsTMinusStartOverTenPlusOne() {
        List<BattleEvent> events = simulate(fatigueFrom(255), LEFT_FIRST_SEED, empty(HUGE_HP), empty(HUGE_HP));
        List<FatigueTicked> expected = IntStream.rangeClosed(1, 35)
                .mapToObj(step -> new FatigueTicked(new Tick(245 + 10 * step), step, step))
                .toList();
        assertThat(eventsOf(FatigueTicked.class, events)).containsExactlyElementsOf(expected);
    }

    @Test
    void gdd62_battleStartsAtTickZeroWithFullStaminaHeroesAndGridsInAnchorOrder() {
        Loadout left = loadout(70,
                placed("elgato01", "EL_GATO", 3, 1),
                placed("duster01", "FEATHER_DUSTER", 1, 1),
                placed("chili001", "BIRD_EYE_CHILI", 2, 0));

        BattleStarted started = (BattleStarted) simulate(LEFT_FIRST_SEED, left, empty(25)).getFirst();

        assertThat(started.tick()).isEqualTo(new Tick(0));
        assertThat(started.seed()).isEqualTo(LEFT_FIRST_SEED);
        assertThat(started.leftHero()).isEqualTo(new HeroInit(ClassCode.CHAOS, new Hp(70), new MilliStamina(EngineLimits.STAMINA_CAP_MILLI)));
        assertThat(started.rightHero()).isEqualTo(new HeroInit(ClassCode.EMO, new Hp(25), new MilliStamina(EngineLimits.STAMINA_CAP_MILLI)));
        assertThat(started.leftGrid().items()).extracting(item -> item.id().value()).containsExactly("chili001", "duster01", "elgato01");
        assertThat(started.leftGrid().bags()).extracting(bag -> bag.id().value()).containsExactly("bag00001", "bag00002", "bag00003", "bag00004");
        assertThat(started.rightGrid().items()).isEmpty();
    }

    @Test
    void gdd62_itemTriggeredCountsDistinctStarLinksFromTheFiringItemAndPerStarMatchSpeedsItUp() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP,
                        placed("popcat01", "POP_CAT", 1, 0),
                        placed("chili001", "BIRD_EYE_CHILI", 0, 0),
                        placed("chili002", "BIRD_EYE_CHILI", 2, 1)),
                empty(HUGE_HP));

        assertThat(eventsOf(ItemTriggered.class, events)).first()
                .isEqualTo(new ItemTriggered(new Tick(17), Side.LEFT, new InstanceId("popcat01"), new ItemCode("POP_CAT"), Side.RIGHT, 2,
                        new MilliStamina(4_200)));
    }

    @Test
    void gdd62_combatStatsSummaryListsEveryGridItemByAnchorWithTriggersAndHpDamage() {
        PlacedItem piggy = placed("piggy001", "PIGGY_BANK", 2, 0);
        PlacedItem elGato = placed("elgato01", "EL_GATO", 1, 0);
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, elGato, piggy), empty(30));
        List<AttackResolved> attacks = eventsOf(AttackResolved.class, events);

        BattleEnded ended = (BattleEnded) events.getLast();
        assertThat(ended.winner()).isEqualTo(BattleWinner.LEFT);
        assertThat(ended.combatStatsSummary().left()).containsExactly(
                new ItemCombatStats(elGato.id(), elGato.code(), attacks.size(), 30, 0, 0),
                new ItemCombatStats(piggy.id(), piggy.code(), 0, 0, 0, 0));
        assertThat(ended.combatStatsSummary().right()).isEmpty();
    }

    @Test
    void gdd62_ownCooldownStatusActionsEmitStatusChangedInCatalogOrderBeforeTheSameTickStatusTicks() {
        InstanceId chili = new InstanceId("chili001");
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("chili001", "BIRD_EYE_CHILI", 0, 0)),
                empty(HUGE_HP));

        assertThat(atTick(30, events)).containsExactly(
                new ItemTriggered(new Tick(30), Side.LEFT, chili, new ItemCode("BIRD_EYE_CHILI"), Side.RIGHT, 0, new MilliStamina(5_000)),
                new StatusChanged(new Tick(30), Side.RIGHT, StatusType.BURN, 2, 2, Optional.of(chili)),
                new StatusChanged(new Tick(30), Side.LEFT, StatusType.HASTE, 1, 1, Optional.of(chili)),
                new StatusTicked(new Tick(30), Side.RIGHT, PeriodicStatus.BURN, 2, 0, 2, 0),
                new StatusChanged(new Tick(30), Side.RIGHT, StatusType.BURN, -1, 1, Optional.empty()));
    }

    @Test
    void gdd62_selfOnlyEffectsTargetTheOwnSide() {
        PlacedItem fish = placed("fish0001", "DRIED_FISH", 0, 0);
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, fish), empty(HUGE_HP));

        assertThat(eventsOf(ItemTriggered.class, events)).isNotEmpty()
                .allSatisfy(triggered -> assertThat(triggered.targetSide()).isEqualTo(Side.LEFT));
    }

    @Test
    void gdd62_anItemThatHitsAndBuffsItselfTargetsTheEnemyAndItsGainedBlockIsCreditedToTheItem() {
        PlacedItem beluga = placed("beluga01", "BELUGA", 0, 0);
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, beluga), empty(HUGE_HP));

        assertThat(atTick(35, events)).extracting(event -> event.getClass().getSimpleName())
                .containsExactly("ItemTriggered", "AttackResolved", "StatusChanged", "StatusChanged");
        assertThat(atTick(35, events)).contains(
                new ItemTriggered(new Tick(35), Side.LEFT, beluga.id(), beluga.code(), Side.RIGHT, 0, new MilliStamina(5_000)),
                new StatusChanged(new Tick(35), Side.LEFT, StatusType.LUCK, 2, 2, Optional.of(beluga.id())),
                new StatusChanged(new Tick(35), Side.LEFT, StatusType.BLOCK, 3, 3, Optional.of(beluga.id())));
        ItemCombatStats stats = ((BattleEnded) events.getLast()).combatStatsSummary().left().getFirst();
        assertThat(stats.triggers()).isPositive();
        assertThat(stats.blockGained()).isEqualTo(3 * stats.triggers());
    }

    @Test
    void gdd4_hasteGainedOnEachActivationSpeedsUpTheNextCooldowns() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("duster01", "ELECTRIC_FEATHER_DUSTER", 0, 0)),
                empty(HUGE_HP));

        assertThat(eventsOf(ItemTriggered.class, events)).extracting(triggered -> triggered.tick().value())
                .startsWith(12, 24, 36, 47);
        assertThat(atTick(12, events)).extracting(event -> event.getClass().getSimpleName())
                .containsExactly("ItemTriggered", "AttackResolved", "StatusChanged");
    }

    @ParameterizedTest
    @ValueSource(longs = {LEFT_FIRST_SEED, RIGHT_FIRST_SEED})
    void d1_firstSideRunsItsWholeBurnPoisonRegenSequenceBeforeTheOtherSide(long seed) {
        List<BattleEvent> events = simulate(seed,
                loadout(HUGE_HP, placed("chili001", "BIRD_EYE_CHILI", 0, 0), placed("banana01", "BANANA_CAT", 1, 0)),
                loadout(HUGE_HP, placed("chili002", "BIRD_EYE_CHILI", 0, 0), placed("banana02", "BANANA_CAT", 1, 0)));
        Side first = eventsOf(BattleStarted.class, events).getFirst().firstSide();

        assertThat(atTick(60, events)).extracting(BattleSimulatorTest::statusStep).filteredOn(step -> !step.isEmpty()).containsExactly(
                first + " BURN ticked", first + " BURN decayed", first + " POISON ticked",
                first.opponent() + " BURN ticked", first.opponent() + " BURN decayed", first.opponent() + " POISON ticked");
    }

    private static String statusStep(BattleEvent event) {
        return switch (event) {
            case StatusTicked ticked -> ticked.side() + " " + ticked.statusType() + " ticked";
            case StatusChanged changed when changed.sourceItemId().isEmpty() -> changed.side() + " " + changed.statusType() + " decayed";
            default -> "";
        };
    }

    private static Side firstSide(long seed) {
        return ((BattleStarted) simulate(seed, empty(HUGE_HP), empty(HUGE_HP)).getFirst()).firstSide();
    }

    private static String instanceOf(BattleEvent event) {
        return switch (event) {
            case ItemTriggered triggered -> triggered.itemInstanceId().value();
            case OutOfStamina outOfStamina -> outOfStamina.itemInstanceId().value();
            default -> "";
        };
    }

    private static int staminaMilestone(BattleEvent event) {
        return switch (event) {
            case ItemTriggered triggered -> triggered.milliStaminaAfter().value();
            case OutOfStamina outOfStamina -> outOfStamina.milliStamina().value();
            default -> throw new AssertionError("not a stamina milestone: " + event);
        };
    }
}
