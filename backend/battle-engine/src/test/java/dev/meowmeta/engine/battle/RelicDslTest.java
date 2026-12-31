package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.RIGHT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.RULES;
import static dev.meowmeta.engine.battle.BattleFixtures.atTick;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.eventsOf;
import static dev.meowmeta.engine.battle.BattleFixtures.fatigueFrom;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static dev.meowmeta.engine.layout.LayoutFixtures.withExtraEffects;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.FreezeSelector;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.OwnItemScope;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.ItemFrozen;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaFrozen;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class RelicDslTest {
    private static final Millis EVERY_SECOND = new Millis(1_000);
    private static final int DUSTER_FIRST_TICK = 16;

    @ParameterizedTest
    @CsvSource({"" + LEFT_FIRST_SEED, "" + RIGHT_FIRST_SEED})
    void gdd63_afterBattleStartStealsBlockAfterBothSidesBattleStartWhoeverWonTheCoinToss(long seed) {
        Effect steal = effect(new Trigger.AfterBattleStart(), new Action.StealBlock(new Permille(300)));
        Effect block = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.BLOCK, 6, Optional.empty()));
        Loadout left = loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, steal));
        Loadout right = loadout(HUGE_HP, placed("mask0002", "MEDICAL_MASK", 0, 0), item("ruby0002", "RUBY_GEM", 1, 0, block));
        List<BattleEvent> events = atTick(0, simulate(seed, left, right));
        assertThat(events.subList(events.size() - 3, events.size())).containsExactly(
                new ItemTriggered(Tick.START, Side.LEFT, id("ruby0001"), item("ruby0001", "RUBY_GEM", 0, 0).code(), Side.RIGHT, 0,
                        new MilliStamina(5_000)),
                changed(0, Side.RIGHT, StatusType.BLOCK, -3, 7, "ruby0001"),
                changed(0, Side.LEFT, StatusType.BLOCK, 3, 3, "ruby0001"));
    }

    @Test
    void gdd63_atMsFiresOnceAtItsTick() {
        Effect blast = effect(new Trigger.AtMs(new Millis(1_200)), new Action.Damage(20, 20, Delivery.RANGED, Optional.empty(), false));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, blast)), empty(HUGE_HP));
        assertThat(attacks("ruby0001", events)).singleElement().satisfies(attack -> {
            assertThat(attack.tick()).isEqualTo(new Tick(12));
            assertThat(attack.rawDamage()).isEqualTo(20);
        });
    }

    @Test
    void gdd63_onCritRunsRightAfterEachCritOfTheOwningHero() {
        Effect alwaysCrit = effect(new Trigger.Passive(), new Action.CritBonus(ModifierTarget.THIS_ITEM, new Permille(1_000), false));
        Effect burnOnCrit = effect(new Trigger.OnCrit(), new Action.ApplyStatus(StatusType.BURN, 2));
        Loadout left = loadout(HUGE_HP, item("duster01", "FEATHER_DUSTER", 0, 0, alwaysCrit), item("mask0001", "MEDICAL_MASK", 2, 0, burnOnCrit));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));
        List<AttackResolved> crits = attacks("duster01", events);
        assertThat(crits).hasSizeGreaterThan(5).allMatch(AttackResolved::isCrit);
        assertThat(crits).allSatisfy(crit -> {
            int at = events.indexOf(crit);
            assertThat(events.get(at + 1)).isInstanceOfSatisfying(ItemTriggered.class, triggered -> {
                assertThat(triggered.itemInstanceId()).isEqualTo(id("mask0001"));
                assertThat(triggered.targetSide()).isEqualTo(Side.RIGHT);
            });
            assertThat(events.get(at + 2)).isInstanceOfSatisfying(StatusChanged.class, burn -> assertThat(burn.delta()).isEqualTo(2));
        });
    }

    @Test
    void gdd63_onOwnItemTriggeredStarTargetsFollowsEachCompletedActivationOfAStarLinkedItemOnly() {
        Effect zap = effect(new Trigger.OnOwnItemTriggered(OwnItemScope.STAR_TARGETS), new Action.Damage(2, 2, Delivery.RANGED, Optional.empty(), true));
        Loadout left = loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), item("ruby0001", "RUBY_GEM", 1, 0, zap),
                placed("electro1", "ELECTRIC_FEATHER_DUSTER", 4, 0));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));
        assertThat(triggerTicks("ruby0001", events)).isEqualTo(triggerTicks("duster01", events)).isNotEmpty();
        BattleEvent firstZap = attacks("ruby0001", events).getFirst();
        List<BattleEvent> firstActivation = atTick(DUSTER_FIRST_TICK, events);
        assertThat(firstActivation.getLast()).isEqualTo(firstZap);
        assertThat(firstActivation.get(firstActivation.size() - 2)).isInstanceOfSatisfying(ItemTriggered.class,
                triggered -> assertThat(triggered.itemInstanceId()).isEqualTo(id("ruby0001")));
    }

    @Test
    void gdd63_onOwnItemTriggeredOwnItemsCountsEveryOtherItemsActivationForEveryNthTrigger() {
        Effect laser = new Effect(new Trigger.OnOwnItemTriggered(OwnItemScope.OWN_ITEMS), List.of(new Condition.EveryNthTrigger(3)), Optional.empty(),
                List.of(new Action.Damage(12, 12, Delivery.RANGED, Optional.empty(), true)));
        Loadout left = loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), item("mask0001", "MEDICAL_MASK", 2, 0, laser),
                placed("duster02", "FEATHER_DUSTER", 4, 0));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));
        int activations = triggerTicks("duster01", events).size() + triggerTicks("duster02", events).size();
        assertThat(attacks("mask0001", events)).hasSize(activations / 3).allMatch(attack -> attack.rawDamage() == 12);
    }

    @Test
    void gdd63_onBlockGainedFiresOncePerMilestoneOfTheBlockGainedThisBattle() {
        Effect start = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.BLOCK, 25, Optional.empty()));
        Effect steady = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.GainStatus(StatusType.BLOCK, 5, Optional.empty()));
        Effect thorns = effect(new Trigger.OnBlockGained(10), new Action.GainStatus(StatusType.THORNS, 1, Optional.empty()));
        Loadout left = loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, start, steady, thorns));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));
        assertThat(atTick(0, events).subList(1, 7)).containsExactly(
                triggered(0, "ruby0001"), changed(0, Side.LEFT, StatusType.BLOCK, 25, 25, "ruby0001"),
                triggered(0, "ruby0001"), changed(0, Side.LEFT, StatusType.THORNS, 1, 1, "ruby0001"),
                triggered(0, "ruby0001"), changed(0, Side.LEFT, StatusType.THORNS, 1, 2, "ruby0001"));
        assertThat(thornsTotals(events, 10)).containsExactly(3);
        assertThat(thornsTotals(events, 20)).isEmpty();
        assertThat(thornsTotals(events, 30)).containsExactly(4);
    }

    @Test
    void gdd63_onEnemyStatusAtLeastFiresOnceTheFirstTimeTheEnemyReachesTheThreshold() {
        Effect poison = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.ApplyStatus(StatusType.POISON, 1));
        Effect blind = effect(new Trigger.OnEnemyStatusAtLeast(StatusType.POISON, 3), new Action.ApplyStatus(StatusType.BLIND, 3));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, poison, blind)), empty(HUGE_HP));
        List<StatusChanged> blinds = changes(events, Side.RIGHT, StatusType.BLIND);
        assertThat(blinds).containsExactly(changed(30, Side.RIGHT, StatusType.BLIND, 3, 3, "ruby0001"));
        assertThat(events.get(events.indexOf(blinds.getFirst()) - 2)).isEqualTo(changed(30, Side.RIGHT, StatusType.POISON, 1, 3, "ruby0001"));
    }

    @Test
    void gdd61_enemyStatusTickIntervalRetimesPoisonOnTheEnemyOnly() {
        Effect poison = effect(new Trigger.BattleStart(), new Action.ApplyStatus(StatusType.POISON, 2));
        Effect faster = effect(new Trigger.Passive(), new Action.EnemyStatusTickInterval(StatusType.POISON, new Millis(1_500)));
        Effect selfPoison = effect(new Trigger.BattleStart(), new Action.ApplyStatus(StatusType.POISON, 1));
        Loadout left = loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, poison, faster));
        Loadout right = loadout(HUGE_HP, item("ruby0002", "RUBY_GEM", 0, 0, selfPoison));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, right);
        assertThat(poisonTicks(events, Side.RIGHT)).startsWith(15, 30, 45, 60);
        assertThat(poisonTicks(events, Side.LEFT)).startsWith(20, 40, 60);
    }

    @Test
    void gdd61_fatigueDamageReductionFloorsTheReducedFatigueOfItsOwnerOnly() {
        Effect halved = effect(new Trigger.Passive(), new Action.FatigueDamageReduction(new Permille(500)));
        List<BattleEvent> events = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, halved)), empty(HUGE_HP));
        assertThat(eventsOf(FatigueTicked.class, events).subList(0, 3)).containsExactly(
                new FatigueTicked(new Tick(1), 0, 1), new FatigueTicked(new Tick(11), 1, 2), new FatigueTicked(new Tick(21), 1, 3));
    }

    @Test
    void gdd63_staminaCostReductionLowersWhatTheItemPays() {
        Effect cheaper = effect(new Trigger.Passive(), new Action.StaminaCostReduction(ModifierTarget.THIS_ITEM, new Permille(500)));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("duster01", "FEATHER_DUSTER", 0, 0, cheaper)), empty(HUGE_HP));
        ItemTriggered first = eventsOf(ItemTriggered.class, events).getFirst();
        assertThat(first.milliStaminaAfter().value()).isEqualTo(5_000 - 350);
    }

    @Test
    void gdd63_damageAmplifyScalesRawDamageOfTaggedOwnItemsByItsStatusFactor() {
        Effect doubleWhenThorny = effect(new Trigger.Passive(), new Action.DamageAmplify(ModifierTarget.OWN_ITEMS, List.of(Tag.WEAPON),
                new Permille(500), Optional.of(new Action.PerStatusStacks(Hero.SELF, StatusType.THORNS, 2))));
        Effect armorOnly = effect(new Trigger.Passive(), new Action.DamageAmplify(ModifierTarget.OWN_ITEMS, List.of(Tag.ARMOR),
                new Permille(1_000), Optional.empty()));
        int plain = firstRaw(item("ruby0001", "RUBY_GEM", 2, 0));
        assertThat(firstRaw(item("ruby0001", "RUBY_GEM", 2, 0, doubleWhenThorny, thorns(4)))).isEqualTo(plain * 2);
        assertThat(firstRaw(item("ruby0001", "RUBY_GEM", 2, 0, doubleWhenThorny, thorns(1)))).isEqualTo(plain);
        assertThat(firstRaw(item("ruby0001", "RUBY_GEM", 2, 0, armorOnly))).isEqualTo(plain);
    }

    @Test
    void gdd63_damageBonusPerStatusStacksReadsTheOwnersStacksAtEachHit() {
        Effect perVampirism = effect(new Trigger.Passive(), new Action.DamageBonus(ModifierTarget.OWN_ITEMS, List.of(Tag.WEAPON, Tag.CAT), 1,
                new Action.PerStatusStacks(Hero.SELF, StatusType.VAMPIRISM, 3)));
        Effect vampirism = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.VAMPIRISM, 6, Optional.empty()));
        assertThat(firstRaw(item("ruby0001", "RUBY_GEM", 2, 0, perVampirism, vampirism)) - firstRaw(item("ruby0001", "RUBY_GEM", 2, 0)))
                .isEqualTo(2);
    }

    @Test
    void gdd63_ownCraftedItemsAreTheRecipeResultsAmongTheOwnersItems() {
        Effect forge = effect(new Trigger.Passive(), new Action.DamageAmplify(ModifierTarget.OWN_CRAFTED_ITEMS, List.of(), new Permille(1_000),
                Optional.empty()));
        Effect plating = effect(new Trigger.Passive(),
                new Action.StatusGainAmplify(ModifierTarget.OWN_CRAFTED_ITEMS, List.of(StatusType.BLOCK), new Permille(350)));
        Loadout left = loadout(HUGE_HP, placed("electro1", "ELECTRIC_FEATHER_DUSTER", 0, 0), placed("duster01", "FEATHER_DUSTER", 1, 0),
                placed("spiked01", "SPIKED_HELMET", 2, 0), placed("helmet01", "MOTORBIKE_HELMET", 4, 0),
                item("ruby0001", "RUBY_GEM", 6, 0, forge, plating));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));
        assertThat(attacks("electro1", events).getFirst().rawDamage()).isBetween(10, 12);
        assertThat(attacks("duster01", events).getFirst().rawDamage()).isBetween(3, 4);
        assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 45, 45, "spiked01"),
                changed(0, Side.LEFT, StatusType.BLOCK, 16, 61, "helmet01"));
    }

    @Test
    void gdd63_effectAmplifyStrengthensWhatTheItemGivesIncludingItsStarTagEffects() {
        Effect giving = effect(new Trigger.Passive(), new Action.EffectAmplify(ModifierTarget.THIS_ITEM, new Permille(1_000)));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), item("ruby0001", "RUBY_GEM", 1, 0, giving)), empty(HUGE_HP));
        assertThat(changes(events, Side.RIGHT, StatusType.BURN).getFirst()).isEqualTo(changed(DUSTER_FIRST_TICK, Side.RIGHT, StatusType.BURN, 2, 2, "ruby0001"));
    }

    @Test
    void gdd63_randomOwnItemSpeedsOneDrawnCooldownItemAndDrawsNothingWithoutCandidates() {
        Effect overload = effect(new Trigger.BattleStart(),
                new Action.SpeedModifier(ModifierTarget.RANDOM_OWN_ITEM, List.of(), new Permille(1_000), false, Optional.empty()));
        Effect armorOverload = effect(new Trigger.BattleStart(),
                new Action.SpeedModifier(ModifierTarget.RANDOM_OWN_ITEM, List.of(Tag.ARMOR), new Permille(1_000), false, Optional.empty()));
        PlacedItem duster = placed("duster01", "FEATHER_DUSTER", 0, 0);
        List<BattleEvent> sped = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, duster, item("ruby0001", "RUBY_GEM", 2, 0, overload)), empty(HUGE_HP));
        List<BattleEvent> none = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, duster, item("ruby0001", "RUBY_GEM", 2, 0, armorOverload)), empty(HUGE_HP));
        List<BattleEvent> plain = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, duster, placed("ruby0001", "RUBY_GEM", 2, 0)), empty(HUGE_HP));
        assertThat(triggerTicks("duster01", sped).getFirst()).isEqualTo(DUSTER_FIRST_TICK / 2);
        assertThat(attacks("duster01", none)).isEqualTo(attacks("duster01", plain));
    }

    @ParameterizedTest
    @CsvSource({"0, 0", "1, 0", "7, 9", "31, 45", "40, 45"})
    void gdd63_gainStatusPerGoldHeldScalesByWholeStepsAndCapsAtMaxStacks(int gold, int block) {
        Effect shark = effect(new Trigger.BattleStart(),
                new Action.GainStatus(StatusType.BLOCK, 3, Optional.of(new Action.GainStatus.PerGoldHeld(2, OptionalInt.of(45)))));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, shark)).withGoldHeld(gold), empty(HUGE_HP));
        assertThat(changes(events, Side.LEFT, StatusType.BLOCK)).extracting(StatusChanged::delta).isEqualTo(block == 0 ? List.of() : List.of(block));
    }

    @Test
    void d5_freezesLongerThanTheBattleStopAtTickSixHundredAndOne() {
        Effect freeze = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.FreezeItem(FreezeSelector.MOST_EXPENSIVE_ENEMY_ITEM, new Millis(60_000)));
        Effect stamina = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.FreezeStamina(new Millis(60_000)));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("ruby0001", "RUBY_GEM", 0, 0, freeze, stamina)),
                loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)));
        assertThat(eventsOf(ItemFrozen.class, events).getFirst()).isEqualTo(new ItemFrozen(new Tick(10), Side.RIGHT, id("duster01"), 601));
        assertThat(eventsOf(StaminaFrozen.class, events).getFirst()).isEqualTo(new StaminaFrozen(new Tick(10), Side.RIGHT, 601));
    }

    @Test
    void gdd71_buildStatsUseTheReducedStaminaCostAndTheStaticDamageAmplify() {
        Effect cheaper = effect(new Trigger.Passive(), new Action.StaminaCostReduction(ModifierTarget.OWN_ITEMS, new Permille(500)));
        Effect amplify = effect(new Trigger.Passive(), new Action.DamageAmplify(ModifierTarget.OWN_ITEMS, List.of(), new Permille(1_000), Optional.empty()));
        Effect perStatus = effect(new Trigger.Passive(), new Action.DamageAmplify(ModifierTarget.OWN_ITEMS, List.of(), new Permille(1_000),
                Optional.of(new Action.PerStatusStacks(Hero.ENEMY, StatusType.BURN, 1))));
        PlacedItem duster = placed("duster01", "FEATHER_DUSTER", 0, 0);
        BuildStats plain = BuildStats.of(RULES, loadout(HUGE_HP, duster));
        BuildStats boosted = BuildStats.of(RULES, loadout(HUGE_HP, duster, item("ruby0001", "RUBY_GEM", 2, 0, cheaper, amplify, perStatus)));
        assertThat(List.of(plain.staminaUseMilliPerSec(), plain.dpsMilli())).containsExactly(700 * 1_000 / 1_600, 3_500 * 1_000 / 1_600);
        assertThat(List.of(boosted.staminaUseMilliPerSec(), boosted.dpsMilli())).containsExactly(350 * 1_000 / 1_600, 7_000 * 1_000 / 1_600);
    }

    private static int firstRaw(PlacedItem extra) {
        Loadout left = loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), extra);
        return attacks("duster01", simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP))).getFirst().rawDamage();
    }

    private static Effect thorns(int stacks) {
        return effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.THORNS, stacks, Optional.empty()));
    }

    private static List<Integer> thornsTotals(List<BattleEvent> events, int tick) {
        return changes(atTick(tick, events), Side.LEFT, StatusType.THORNS).stream().map(StatusChanged::newTotal).toList();
    }

    private static List<Integer> poisonTicks(List<BattleEvent> events, Side side) {
        return eventsOf(StatusTicked.class, events).stream()
                .filter(ticked -> ticked.side() == side && ticked.statusType() == PeriodicStatus.POISON)
                .map(ticked -> ticked.tick().value())
                .toList();
    }

    private static Effect effect(Trigger trigger, Action action) {
        return new Effect(trigger, List.of(), Optional.empty(), List.of(action));
    }

    private static PlacedItem item(String id, String code, int x, int y, Effect... extra) {
        return new PlacedItem(new InstanceId(id), withExtraEffects(code, extra), Rotation.R0, new Cell(x, y));
    }

    private static ItemTriggered triggered(int tick, String source) {
        return new ItemTriggered(new Tick(tick), Side.LEFT, id(source), item(source, "RUBY_GEM", 0, 0).code(), Side.LEFT, 0,
                new MilliStamina(5_000));
    }

    private static List<AttackResolved> attacks(String instanceId, List<BattleEvent> events) {
        return eventsOf(AttackResolved.class, events).stream().filter(attack -> attack.itemInstanceId().equals(id(instanceId))).toList();
    }

    private static List<Integer> triggerTicks(String instanceId, List<BattleEvent> events) {
        return eventsOf(ItemTriggered.class, events).stream()
                .filter(triggered -> triggered.itemInstanceId().equals(id(instanceId)) && triggered.tick().value() > 0)
                .map(triggered -> triggered.tick().value())
                .toList();
    }

    private static List<StatusChanged> changes(List<BattleEvent> events, Side side, StatusType status) {
        return eventsOf(StatusChanged.class, events).stream().filter(change -> change.side() == side && change.statusType() == status).toList();
    }

    private static StatusChanged changed(int tick, Side side, StatusType status, int delta, int total, String source) {
        return new StatusChanged(new Tick(tick), side, status, delta, total, Optional.of(id(source)));
    }

    private static InstanceId id(String value) {
        return new InstanceId(value);
    }
}
