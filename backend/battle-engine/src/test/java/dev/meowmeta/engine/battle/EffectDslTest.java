package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.RIGHT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.afterCoinToss;
import static dev.meowmeta.engine.battle.BattleFixtures.atTick;
import static dev.meowmeta.engine.battle.BattleFixtures.bagAt;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.eventsOf;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.battle.BattleFixtures.starterBackpack;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.HeroHealed;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.MilliStaminaDelta;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaChanged;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class EffectDslTest {
    private static final Tick START = new Tick(0);
    private static final int FULL_STAMINA = 5_000;

    @Test
    void gdd63_battleStartRunsFirstSideThenOtherSideInScanOrderWithBagBeforeItemOnTheSameAnchor() {
        Loadout left = loadout(
                List.of(bagAt("suitcas1", "RICH_CASH_SUITCASE", 0, 0), starterBackpack("bag00001", 2, 0)),
                placed("helmet01", "MOTORBIKE_HELMET", 0, 0),
                placed("mask0001", "MEDICAL_MASK", 2, 0));
        Loadout right = BattleFixtures.loadout(HUGE_HP, placed("mask0002", "MEDICAL_MASK", 0, 0));
        List<BattleEvent> events = simulate(RIGHT_FIRST_SEED, left, right);
        assertThat(afterBattleStarted(events)).containsExactly(
                triggered(START, Side.RIGHT, "mask0002", "MEDICAL_MASK", Side.RIGHT, 0, FULL_STAMINA),
                changed(START, Side.RIGHT, StatusType.BLOCK, 4, 4, "mask0002"),
                triggered(START, Side.LEFT, "suitcas1", "RICH_CASH_SUITCASE", Side.LEFT, 0, FULL_STAMINA),
                changed(START, Side.LEFT, StatusType.BLOCK, 6, 6, "suitcas1"),
                triggered(START, Side.LEFT, "helmet01", "MOTORBIKE_HELMET", Side.LEFT, 0, FULL_STAMINA),
                changed(START, Side.LEFT, StatusType.BLOCK, 16, 22, "helmet01"),
                triggered(START, Side.LEFT, "mask0001", "MEDICAL_MASK", Side.LEFT, 0, FULL_STAMINA),
                changed(START, Side.LEFT, StatusType.BLOCK, 4, 26, "mask0001"));
        assertThat(((BattleEnded) events.getLast()).combatStatsSummary().left()).containsExactly(
                new ItemCombatStats(id("helmet01"), code("MOTORBIKE_HELMET"), 1, 0, 16, 0),
                new ItemCombatStats(id("mask0001"), code("MEDICAL_MASK"), 1, 0, 4, 0));
    }

    @Test
    void gdd63_bagContentsSpeedModifierAndHeroHasteMultiplyIntoTheItemCooldownSpeed() {
        List<BattleEvent> inBag = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("chaosbg1", "CHAOS_POTTY_BAG", 0, 0)), placed("sandal01", "HONEYCOMB_SANDAL", 0, 0)),
                empty(HUGE_HP));
        List<BattleEvent> outsideBag = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("chaosbg1", "CHAOS_POTTY_BAG", 0, 0), starterBackpack("bag00001", 2, 0)),
                        placed("sandal01", "HONEYCOMB_SANDAL", 2, 0)),
                empty(HUGE_HP));
        assertThat(afterBattleStarted(inBag)).containsExactly(
                triggered(START, Side.LEFT, "chaosbg1", "CHAOS_POTTY_BAG", Side.LEFT, 0, FULL_STAMINA),
                changed(START, Side.LEFT, StatusType.HASTE, 1, 1, "chaosbg1"));
        assertThat(firstTriggerTick("sandal01", inBag)).isEqualTo(17);
        assertThat(firstTriggerTick("sandal01", outsideBag)).isEqualTo(19);
    }

    @Test
    void a3_foodComboSpeedsUpOrthogonallyAdjacentFoodsOfDifferentCodes() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("chili001", "BIRD_EYE_CHILI", 0, 0), placed("fish0001", "DRIED_FISH", 1, 0)),
                empty(HUGE_HP));
        assertThat(firstTriggerTick("chili001", events)).isEqualTo(28);
        assertThat(firstTriggerTick("fish0001", events)).isEqualTo(46);
    }

    @Test
    void gdd63_passiveStarDamageBonusAndSpeedReachTheStarTargetWithoutAnEvent() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("bongo001", "BONGO_CAT", 0, 0), placed("elgato01", "EL_GATO", 0, 1)),
                empty(HUGE_HP));
        int rolled = firstRolledDamage(LEFT_FIRST_SEED, 6, 9);
        AttackResolved first = eventsOf(AttackResolved.class, events).getFirst();
        assertThat(atTick(0, events)).hasSize(1);
        assertThat(first.tick()).isEqualTo(new Tick(20));
        assertThat(first.rawDamage()).isEqualTo(rolled + 1);
        assertThat(statsOf("bongo001", events).triggers()).isZero();
    }

    @Test
    void gdd63_starEffectAmplifyScalesStarReceivedValuesAndTheChargerBagGrantsEmpower() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("techbag1", "TECH_CHARGER_BACKPACK", 0, 0), bagAt("leather1", "LEATHER_POUCH", 0, 2)),
                        placed("elgato01", "EL_GATO", 0, 0),
                        placed("bongo001", "BONGO_CAT", 0, 2)),
                empty(HUGE_HP));
        int rolled = firstRolledDamage(LEFT_FIRST_SEED, 6, 9);
        assertThat(afterBattleStarted(events)).containsExactly(
                triggered(START, Side.LEFT, "techbag1", "TECH_CHARGER_BACKPACK", Side.LEFT, 0, FULL_STAMINA),
                changed(START, Side.LEFT, StatusType.EMPOWER, 2, 2, "techbag1"));
        AttackResolved first = eventsOf(AttackResolved.class, events).getFirst();
        assertThat(first.tick()).isEqualTo(new Tick(19));
        assertThat(first.rawDamage()).isEqualTo(rolled + 1 + 2);
    }

    @Test
    void gdd63_starEffectAmplifySkipsPerStarMatchOnThisItem() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("techbag1", "TECH_CHARGER_BACKPACK", 0, 0)),
                        placed("popcat01", "POP_CAT", 0, 0),
                        placed("chili001", "BIRD_EYE_CHILI", 1, 0),
                        placed("fish0001", "DRIED_FISH", 1, 1)),
                empty(HUGE_HP));
        assertThat(firstTriggerTick("popcat01", events)).isEqualTo(17);
    }

    @Test
    void gdd63_everyMsFiresOnTicksCountedFromZeroUnaffectedByHeroSpeed() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("tearpch1", "EMO_TEAR_POUCH", 0, 0), bagAt("chaosbg1", "CHAOS_POTTY_BAG", 2, 0))),
                empty(HUGE_HP));
        Tick tick = new Tick(40);
        assertThat(atTick(40, events)).containsExactly(
                triggered(tick, Side.LEFT, "tearpch1", "EMO_TEAR_POUCH", Side.RIGHT, 0, FULL_STAMINA),
                changed(tick, Side.RIGHT, StatusType.POISON, 1, 1, "tearpch1"),
                new HeroHealed(tick, Side.LEFT, id("tearpch1"), 2, 0),
                new StatusTicked(tick, Side.RIGHT, PeriodicStatus.POISON, 1, 0, 1, 0));
        assertThat(triggerTicks("tearpch1", events)).containsExactlyElementsOf(IntStream.rangeClosed(1, 15).map(step -> 40 * step).boxed().toList());
    }

    @Test
    void gdd63_staminaActionAddsUpToTheCapAndEmitsStaminaChangedOnlyWhenTheValueChanges() {
        List<BattleEvent> spending = simulate(LEFT_FIRST_SEED,
                loadout(List.of(bagAt("beltpch1", "BELT_POUCH", 0, 0), starterBackpack("bag00001", 1, 0)),
                        placed("spear001", "PIXEL_PIG_SPEAR", 1, 0)),
                empty(HUGE_HP));
        List<BattleEvent> full = simulate(LEFT_FIRST_SEED, loadout(List.of(bagAt("beltpch1", "BELT_POUCH", 0, 0))), empty(HUGE_HP));
        Tick tick = new Tick(50);
        assertThat(atTick(50, spending)).containsExactly(
                triggered(tick, Side.LEFT, "beltpch1", "BELT_POUCH", Side.LEFT, 0, 3_800),
                new StaminaChanged(tick, Side.LEFT, new MilliStaminaDelta(500), new MilliStamina(4_300), id("beltpch1")));
        assertThat(atTick(50, full)).containsExactly(triggered(tick, Side.LEFT, "beltpch1", "BELT_POUCH", Side.LEFT, 0, FULL_STAMINA));
    }

    @Test
    void gdd63_onHitChanceDrawsOnceAfterTheThreeAttackDrawsOfEachLandedHit() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("sandal01", "HONEYCOMB_SANDAL", 0, 0)),
                empty(HUGE_HP));
        SeededRng reference = afterCoinToss(LEFT_FIRST_SEED);
        List<Boolean> expectedBlind = new ArrayList<>();
        List<Boolean> actualBlind = new ArrayList<>();
        for (int index = 0; index < events.size(); index++) {
            if (events.get(index) instanceof AttackResolved attack) {
                assertThat(attack.isMissed()).isFalse();
                reference.next();
                reference.next();
                reference.next();
                expectedBlind.add(reference.below(1_000) < 200);
                actualBlind.add(events.get(index + 1) instanceof StatusChanged blind && blind.statusType() == StatusType.BLIND
                        && blind.sourceItemId().equals(Optional.of(id("sandal01"))));
            }
        }
        assertThat(actualBlind).containsExactlyElementsOf(expectedBlind).contains(true, false);
    }

    @Test
    void gdd61_missedAttackSkipsEveryOnHitEffectOfTheItem() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("huhcat01", "HUH_CAT", 0, 0)));
        Predicate<BattleEvent> elGatoBuff = event -> event instanceof StatusChanged changed
                && changed.sourceItemId().equals(Optional.of(id("elgato01")));
        List<Boolean> missed = new ArrayList<>();
        for (int index = 0; index < events.size(); index++) {
            if (events.get(index) instanceof AttackResolved attack && attack.side() == Side.LEFT) {
                missed.add(attack.isMissed());
                if (attack.isMissed()) {
                    assertThat(events.get(index + 1)).isNot(new org.assertj.core.api.Condition<>(elGatoBuff, "El Gato buff"));
                } else {
                    assertThat(events.subList(index + 1, index + 3)).extracting(event -> ((StatusChanged) event).statusType())
                            .containsExactly(StatusType.VAMPIRISM, StatusType.LUCK);
                }
            }
        }
        assertThat(missed).contains(true, false);
    }

    @Test
    void gdd63_onHitTakenRunsBeforeBlockAndItsChanceDrawsAfterTheAttackDraws() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("potlid01", "POT_LID_SHIELD", 0, 0)));
        SeededRng reference = afterCoinToss(LEFT_FIRST_SEED);
        int hits = 0;
        List<Boolean> lidTriggered = new ArrayList<>();
        for (int index = 0; index < events.size() && hits < 12; index++) {
            if (events.get(index) instanceof AttackResolved attack && attack.side() == Side.LEFT) {
                reference.next();
                boolean crit = reference.below(1_000) < 30 * hits;
                int raw = rolledDamage(reference, 6, 9);
                boolean blocked = reference.below(1_000) < 400;
                int dealt = crit ? raw * 3 / 2 : raw;
                assertThat(attack.isMissed()).isFalse();
                assertThat(attack.isCrit()).isEqualTo(crit);
                assertThat(attack.rawDamage()).isEqualTo(raw);
                assertThat(attack.hpLost()).isEqualTo(blocked ? Math.max(0, dealt - 6) : dealt);
                if (blocked) {
                    ItemTriggered lid = (ItemTriggered) events.get(index - 2);
                    assertThat(lid).isEqualTo(triggered(attack.tick(), Side.RIGHT, "potlid01", "POT_LID_SHIELD", Side.LEFT, 0, FULL_STAMINA));
                    StaminaChanged drain = (StaminaChanged) events.get(index - 1);
                    assertThat(drain.side()).isEqualTo(Side.LEFT);
                    assertThat(drain.delta()).isEqualTo(new MilliStaminaDelta(-500));
                } else {
                    assertThat(events.get(index - 1)).isInstanceOf(ItemTriggered.class)
                            .extracting(event -> ((ItemTriggered) event).itemInstanceId()).isEqualTo(id("elgato01"));
                }
                lidTriggered.add(blocked);
                hits++;
            }
        }
        assertThat(lidTriggered).contains(true, false);
    }

    @Test
    void d1_onHitTakenRunsForEveryHitSoThePotLidTriggersSeveralTimesInOneTick() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP,
                        placed("duster01", "FEATHER_DUSTER", 0, 0), placed("duster02", "FEATHER_DUSTER", 1, 0),
                        placed("duster03", "FEATHER_DUSTER", 2, 0), placed("duster04", "FEATHER_DUSTER", 3, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("potlid01", "POT_LID_SHIELD", 0, 0)));
        Map<Integer, Long> lidTriggersPerTick = eventsOf(ItemTriggered.class, events).stream()
                .filter(triggered -> triggered.itemInstanceId().equals(id("potlid01")))
                .collect(Collectors.groupingBy(triggered -> triggered.tick().value(), Collectors.counting()));
        Map<Integer, Long> leftHitsPerTick = eventsOf(AttackResolved.class, events).stream()
                .filter(attack -> attack.side() == Side.LEFT && !attack.isMissed())
                .collect(Collectors.groupingBy(attack -> attack.tick().value(), Collectors.counting()));

        assertThat(lidTriggersPerTick).containsValue(2L);
        lidTriggersPerTick.forEach((tick, lids) -> assertThat(lids).isLessThanOrEqualTo(leftHitsPerTick.get(tick)));
    }

    @Test
    void gdd63_onBlockDepletedFirstFiresOnceRightAfterTheHitThatEmptiedBlock() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("cardbrd1", "CARDBOARD_ARMOR", 0, 0)));
        int depletedAt = depletionIndex(events);
        assertThat(events.get(depletedAt)).isInstanceOf(AttackResolved.class);
        Tick tick = events.get(depletedAt).tick();
        assertThat(events.subList(depletedAt + 1, depletedAt + 3)).containsExactly(
                triggered(tick, Side.RIGHT, "cardbrd1", "CARDBOARD_ARMOR", Side.RIGHT, 0, FULL_STAMINA),
                changed(tick, Side.RIGHT, StatusType.THORNS, 4, 4, "cardbrd1"));
        assertThat(triggerTicks("cardbrd1", events)).containsExactly(0, tick.value());
        assertThat(eventsOf(AttackResolved.class, events.subList(depletedAt + 1, events.size())))
                .filteredOn(attack -> !attack.isMissed())
                .isNotEmpty()
                .allSatisfy(attack -> {
                    assertThat(attack.thornsReflected()).isEqualTo(Math.min(4, attack.blockAbsorbed() + attack.hpLost()));
                    assertThat(attack.thornsBlockAbsorbed()).isZero();
                    assertThat(attack.thornsHpLost()).isEqualTo(attack.thornsReflected());
                });
    }

    @Test
    void gdd63_onBlockDepletedFirstRunsRightAfterTheBurnDecayThatFollowsTheEmptyingBurnTick() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("chili001", "BIRD_EYE_CHILI", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("cardbrd1", "CARDBOARD_ARMOR", 0, 0)));
        int depletedAt = depletionIndex(events);
        assertThat(events.get(depletedAt)).isInstanceOf(StatusTicked.class);
        Tick tick = events.get(depletedAt).tick();
        assertThat(events.subList(depletedAt + 1, depletedAt + 4)).containsExactly(
                new StatusChanged(tick, Side.RIGHT, StatusType.BURN, -1, ((StatusChanged) events.get(depletedAt + 1)).newTotal(), Optional.empty()),
                triggered(tick, Side.RIGHT, "cardbrd1", "CARDBOARD_ARMOR", Side.RIGHT, 0, FULL_STAMINA),
                changed(tick, Side.RIGHT, StatusType.THORNS, 4, 4, "cardbrd1"));
    }

    @Test
    void gdd63_onBlockDepletedFirstRunsRightAfterTheDestroyEnemyBlockThatEmptiedBlock() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("smudge01", "SMUDGE_CAT", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("cardbrd1", "CARDBOARD_ARMOR", 0, 0)));
        int depletedAt = depletionIndex(events);
        Tick tick = events.get(depletedAt).tick();
        assertThat(events.get(depletedAt)).isInstanceOfSatisfying(StatusChanged.class, removed -> {
            assertThat(removed.statusType()).isEqualTo(StatusType.BLOCK);
            assertThat(removed.newTotal()).isZero();
            assertThat(removed.sourceItemId()).contains(id("smudge01"));
        });
        assertThat(events.subList(depletedAt + 1, depletedAt + 3)).containsExactly(
                triggered(tick, Side.RIGHT, "cardbrd1", "CARDBOARD_ARMOR", Side.RIGHT, 0, FULL_STAMINA),
                changed(tick, Side.RIGHT, StatusType.THORNS, 4, 4, "cardbrd1"));
    }

    @Test
    void gdd63_destroyEnemyBlockRemovesBlockAfterTheHitAndItsOwnOnHitStatus() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("sacred01", "SACRED_FLAME_SANDAL", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("cardbrd1", "CARDBOARD_ARMOR", 0, 0)));
        List<BattleEvent> unblocked = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("sacred01", "SACRED_FLAME_SANDAL", 0, 0)),
                empty(HUGE_HP));
        int raw = firstRolledDamage(LEFT_FIRST_SEED, 7, 10);
        Tick tick = new Tick(18);
        assertThat(atTick(18, events)).containsExactly(
                triggered(tick, Side.LEFT, "sacred01", "SACRED_FLAME_SANDAL", Side.RIGHT, 0, 4_100),
                new AttackResolved(tick, Side.LEFT, id("sacred01"), raw, false, false, false, raw, 0, 0, 0, 0, 0),
                changed(tick, Side.RIGHT, StatusType.BURN, 3, 3, "sacred01"),
                changed(tick, Side.RIGHT, StatusType.BLOCK, -2, 20 - raw - 2, "sacred01"));
        assertThat(atTick(18, unblocked)).extracting(event -> event.getClass().getSimpleName())
                .containsExactly("ItemTriggered", "AttackResolved", "StatusChanged");
    }

    @Test
    void gdd63_applyStatusIsReducedByTheTargetThenDrainsItsNegatePoolAndEmitsOnlyWhatLands() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("venom001", "VENOM_KING_BANANA_CAT", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("mask0001", "MEDICAL_MASK", 0, 0), placed("emerald1", "EMERALD_GEM", 1, 0)));
        assertThat(atTick(24, events)).containsExactly(
                triggered(new Tick(24), Side.LEFT, "venom001", "VENOM_KING_BANANA_CAT", Side.RIGHT, 0, FULL_STAMINA),
                changed(new Tick(24), Side.RIGHT, StatusType.POISON, 1, 1, "venom001"),
                new HeroHealed(new Tick(24), Side.LEFT, id("venom001"), 5, 0),
                changed(new Tick(24), Side.LEFT, StatusType.REGEN, 1, 1, "venom001"));
        assertThat(atTick(48, events)).contains(changed(new Tick(48), Side.RIGHT, StatusType.POISON, 3, 4, "venom001"));
    }

    @Test
    void gdd63_starEffectAmplifyScalesAGemStarTagReductionAndAFullyNegatedApplyEmitsNothing() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("venom001", "VENOM_KING_BANANA_CAT", 0, 0)),
                loadout(List.of(bagAt("techbag1", "TECH_CHARGER_BACKPACK", 0, 0)),
                        placed("mask0001", "MEDICAL_MASK", 0, 0), placed("emerald1", "EMERALD_GEM", 1, 0)));
        assertThat(atTick(24, events)).containsExactly(
                triggered(new Tick(24), Side.LEFT, "venom001", "VENOM_KING_BANANA_CAT", Side.RIGHT, 0, FULL_STAMINA),
                new HeroHealed(new Tick(24), Side.LEFT, id("venom001"), 5, 0),
                changed(new Tick(24), Side.LEFT, StatusType.REGEN, 1, 1, "venom001"));
        assertThat(atTick(48, events)).contains(changed(new Tick(48), Side.RIGHT, StatusType.POISON, 2, 2, "venom001"));
    }

    @Test
    void gdd63_healReportsTheActionAmountAndTheHpActuallyHealedAndCreditsTheItem() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("banana01", "BANANA_CAT", 0, 0)),
                BattleFixtures.loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0)));
        assertThat(atTick(28, events)).contains(new HeroHealed(new Tick(28), Side.LEFT, id("banana01"), 3, 3));
        int healed = eventsOf(HeroHealed.class, events).stream()
                .filter(heal -> heal.sourceItemId().equals(id("banana01"))).mapToInt(HeroHealed::hpHealed).sum();
        assertThat(statsOf("banana01", events).hpHealed()).isEqualTo(healed).isPositive();
    }

    @Test
    void gdd63_cleanseRemovesEveryStackOfOneBuffAndDrawsNothingWhenNoBuffIsLeft() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("huhcat01", "HUH_CAT", 0, 0)),
                loadout(List.of(bagAt("chaosbg1", "CHAOS_POTTY_BAG", 0, 0))));
        Tick first = new Tick(36);
        Tick second = new Tick(72);
        assertThat(atTick(36, events)).containsExactly(
                triggered(first, Side.LEFT, "huhcat01", "HUH_CAT", Side.RIGHT, 0, FULL_STAMINA),
                changed(first, Side.RIGHT, StatusType.BLIND, 1, 1, "huhcat01"),
                changed(first, Side.RIGHT, StatusType.COLD, 1, 1, "huhcat01"),
                changed(first, Side.RIGHT, StatusType.HASTE, -1, 0, "huhcat01"));
        assertThat(atTick(72, events)).containsExactly(
                triggered(second, Side.LEFT, "huhcat01", "HUH_CAT", Side.RIGHT, 0, FULL_STAMINA),
                changed(second, Side.RIGHT, StatusType.BLIND, 1, 2, "huhcat01"),
                changed(second, Side.RIGHT, StatusType.COLD, 1, 2, "huhcat01"));
    }

    @Test
    void gdd63_cleansePicksAPresentStatusInStatusTypeOrderByOneDrawModuloTheCount() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("huhcat01", "HUH_CAT", 0, 0)),
                loadout(List.of(bagAt("chaosbg1", "CHAOS_POTTY_BAG", 0, 0), bagAt("techbag1", "TECH_CHARGER_BACKPACK", 2, 0))));
        StatusType picked = List.of(StatusType.HASTE, StatusType.EMPOWER).get(afterCoinToss(LEFT_FIRST_SEED).below(2));
        int stacks = picked == StatusType.HASTE ? 1 : 2;
        assertThat(atTick(36, events).getLast()).isEqualTo(changed(new Tick(36), Side.RIGHT, picked, -stacks, 0, "huhcat01"));
    }

    @Test
    void gdd63_damageBonusFromAnEveryMsSourceAccumulatesOnItsStarTargetForTheRestOfTheBattle() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("elgato01", "EL_GATO", 0, 0), placed("powerbk1", "POWER_BANK", 1, 0)),
                empty(HUGE_HP));
        SeededRng reference = afterCoinToss(LEFT_FIRST_SEED);
        List<Integer> expected = new ArrayList<>();
        for (int attack = 0; attack < 3; attack++) {
            reference.next();
            reference.next();
            expected.add(rolledDamage(reference, 6, 9) + attack);
        }
        assertThat(eventsOf(AttackResolved.class, events)).extracting(AttackResolved::tick, AttackResolved::rawDamage).startsWith(
                org.assertj.core.groups.Tuple.tuple(new Tick(21), expected.get(0)),
                org.assertj.core.groups.Tuple.tuple(new Tick(42), expected.get(1)),
                org.assertj.core.groups.Tuple.tuple(new Tick(63), expected.get(2)));
        assertThat(atTick(30, events)).containsExactly(
                triggered(new Tick(30), Side.LEFT, "powerbk1", "POWER_BANK", Side.LEFT, 1, 4_900),
                new StaminaChanged(new Tick(30), Side.LEFT, new MilliStaminaDelta(100), new MilliStamina(5_000), id("powerbk1")));
    }

    @Test
    void gdd63_everyNthTriggerHoldsOnEveryNthActivationOfTheItem() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)),
                empty(HUGE_HP));
        List<Boolean> hasteByActivation = new ArrayList<>();
        for (int index = 0; index < events.size(); index++) {
            if (events.get(index) instanceof ItemTriggered) {
                hasteByActivation.add(index + 2 < events.size() && events.get(index + 2) instanceof StatusChanged haste
                        && haste.statusType() == StatusType.HASTE);
            }
        }
        assertThat(hasteByActivation).hasSizeGreaterThan(4);
        assertThat(hasteByActivation).containsExactlyElementsOf(IntStream.rangeClosed(1, hasteByActivation.size()).mapToObj(n -> n % 2 == 0).toList());
    }

    @Test
    void gdd63_starTagEveryMsFiresOnceAndRunsItsActionsForEachMatchingTarget() {
        List<BattleEvent> armored = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP,
                        placed("helmet01", "MOTORBIKE_HELMET", 0, 0),
                        placed("rubygem1", "RUBY_GEM", 2, 0),
                        placed("cardbrd1", "CARDBOARD_ARMOR", 3, 0)),
                empty(HUGE_HP));
        List<BattleEvent> weaponOnly = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("rubygem1", "RUBY_GEM", 1, 0), placed("sandal01", "HONEYCOMB_SANDAL", 0, 0)),
                empty(HUGE_HP));
        Tick tick = new Tick(40);
        assertThat(atTick(40, armored)).containsExactly(
                triggered(tick, Side.LEFT, "rubygem1", "RUBY_GEM", Side.LEFT, 2, FULL_STAMINA),
                new HeroHealed(tick, Side.LEFT, id("rubygem1"), 3, 0),
                new HeroHealed(tick, Side.LEFT, id("rubygem1"), 3, 0));
        assertThat(triggerTicks("rubygem1", weaponOnly)).isEmpty();
    }

    @Test
    void d1_starGrantedOnHitEffectRunsAfterTheTargetsOwnEffectsAndIsCreditedToTheGem() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                BattleFixtures.loadout(HUGE_HP, placed("sandal01", "HONEYCOMB_SANDAL", 0, 0), placed("rubygem1", "RUBY_GEM", 1, 0)),
                empty(HUGE_HP));
        SeededRng reference = afterCoinToss(LEFT_FIRST_SEED);
        reference.next();
        reference.next();
        int raw = rolledDamage(reference, 4, 6);
        boolean blind = reference.below(1_000) < 200;
        Tick tick = new Tick(19);
        List<BattleEvent> expected = new ArrayList<>(List.of(
                triggered(tick, Side.LEFT, "sandal01", "HONEYCOMB_SANDAL", Side.RIGHT, 0, 4_100),
                new AttackResolved(tick, Side.LEFT, id("sandal01"), raw, false, false, false, 0, raw, 0, 0, 0, 0)));
        if (blind) {
            expected.add(changed(tick, Side.RIGHT, StatusType.BLIND, 1, 1, "sandal01"));
        }
        expected.add(changed(tick, Side.RIGHT, StatusType.BURN, 1, 1, "rubygem1"));
        assertThat(atTick(19, events)).containsExactlyElementsOf(expected);
        assertThat(statsOf("rubygem1", events).triggers()).isZero();
    }

    private static int depletionIndex(List<BattleEvent> events) {
        int block = 0;
        for (int index = 0; index < events.size(); index++) {
            int before = block;
            switch (events.get(index)) {
                case StatusChanged changed when changed.side() == Side.RIGHT && changed.statusType() == StatusType.BLOCK -> block += changed.delta();
                case AttackResolved attack when attack.side() == Side.LEFT -> block -= attack.blockAbsorbed();
                case StatusTicked ticked when ticked.side() == Side.RIGHT -> block -= ticked.blockAbsorbed();
                default -> {
                }
            }
            if (before > 0 && block == 0) {
                return index;
            }
        }
        throw new AssertionError("RIGHT block never emptied");
    }

    private static List<BattleEvent> afterBattleStarted(List<BattleEvent> events) {
        List<BattleEvent> tickZero = atTick(0, events);
        return tickZero.subList(1, tickZero.size());
    }

    private static int firstRolledDamage(long seed, int min, int max) {
        SeededRng reference = afterCoinToss(seed);
        reference.next();
        reference.next();
        return rolledDamage(reference, min, max);
    }

    private static int rolledDamage(SeededRng reference, int min, int max) {
        return min + reference.below(max - min + 1);
    }

    private static int firstTriggerTick(String instanceId, List<BattleEvent> events) {
        return triggerTicks(instanceId, events).getFirst();
    }

    private static List<Integer> triggerTicks(String instanceId, List<BattleEvent> events) {
        return eventsOf(ItemTriggered.class, events).stream()
                .filter(triggered -> triggered.itemInstanceId().equals(id(instanceId)))
                .map(triggered -> triggered.tick().value())
                .toList();
    }

    private static ItemCombatStats statsOf(String instanceId, List<BattleEvent> events) {
        BattleEnded ended = (BattleEnded) events.getLast();
        return java.util.stream.Stream.concat(ended.combatStatsSummary().left().stream(), ended.combatStatsSummary().right().stream())
                .filter(stats -> stats.itemInstanceId().equals(id(instanceId)))
                .findFirst()
                .orElseThrow();
    }

    private static ItemTriggered triggered(Tick tick, Side side, String instanceId, String code, Side target, int stars, int milliStaminaAfter) {
        return new ItemTriggered(tick, side, id(instanceId), code(code), target, stars, new MilliStamina(milliStaminaAfter));
    }

    private static StatusChanged changed(Tick tick, Side side, StatusType status, int delta, int total, String source) {
        return new StatusChanged(tick, side, status, delta, total, Optional.of(id(source)));
    }

    private static InstanceId id(String value) {
        return new InstanceId(value);
    }

    private static ItemCode code(String value) {
        return new ItemCode(value);
    }
}
