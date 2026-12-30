package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.RIGHT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.bagAt;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.eventsOf;
import static dev.meowmeta.engine.battle.BattleFixtures.fatigueFrom;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static dev.meowmeta.engine.layout.LayoutFixtures.withExtraEffects;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.FreezeSelector;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleWinner;
import dev.meowmeta.engine.event.DivineShieldChanged;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.HeroHealed;
import dev.meowmeta.engine.event.HeroRevived;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ItemFrozen;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;
import org.junit.jupiter.api.Test;

class FullEffectDslTest {
    private static final Millis EVERY_SECOND = new Millis(1_000);
    private static final int DUSTER_FIRST_TICK = 16;
    private static final FoodCombo FOOD_COMBO = new FoodCombo(LayoutFixtures.CATALOG.rules().foodCombo());

    @Test
    void gdd63_onHpBelowFiresOnceRightAfterTheHitThatCrossesTheThreshold() {
        Effect heal = effect(new Trigger.OnHpBelow(new Permille(1_000)), new Action.Heal(1));
        Loadout right = loadout(20, item("mask0001", "MEDICAL_MASK", 0, 0, heal));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)), right);

        List<HeroHealed> heals = eventsOf(HeroHealed.class, events);
        assertThat(heals).hasSize(1);
        int firstHitLosingHp = indexOf(events, event -> event instanceof AttackResolved attack && attack.hpLost() > 0);
        assertThat(events.get(firstHitLosingHp + 1)).isInstanceOf(ItemTriggered.class);
        assertThat(events.get(firstHitLosingHp + 2)).isEqualTo(heals.getFirst());
    }

    @Test
    void gdd63_onFatigueStartRunsAtTheStartTickBeforeThatTicksFatigueTicked() {
        Effect block = effect(new Trigger.OnFatigueStart(), new Action.GainStatus(StatusType.BLOCK, 3, Optional.empty()));
        Loadout left = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, block));

        List<BattleEvent> events = simulate(fatigueFrom(5), LEFT_FIRST_SEED, left, empty(HUGE_HP));

        int changed = indexOf(events, event -> event instanceof StatusChanged status && status.delta() == 3);
        int fatigue = indexOf(events, FatigueTicked.class::isInstance);
        assertThat(events.get(changed).tick()).isEqualTo(new Tick(5));
        assertThat(changed).isLessThan(fatigue);
        assertThat(eventsOf(StatusChanged.class, events)).filteredOn(status -> status.delta() == 3).hasSize(1);
    }

    @Test
    void gdd63_hpBelowEnemyHasStatusAndEnemyDebuffCountReadHeroStateWhenChecked() {
        SideRuntime own = SideRuntime.of(Side.LEFT, empty(10), BattleFixtures.RULES);
        SideRuntime enemy = SideRuntime.of(Side.RIGHT, empty(10), BattleFixtures.RULES);
        Source source = new Source.OfItem(placed("mask0001", "MEDICAL_MASK", 0, 0));
        EffectInstance.Key key = new EffectInstance.Key(source.id(), 0, Optional.empty());
        SeededRng rng = new SeededRng(1L);
        TriggeredEffect.Check hpBelowHalf = EffectInterpreter.condition(source, new Condition.HpBelow(new Permille(500)));
        TriggeredEffect.Check enemyPoisoned = EffectInterpreter.condition(source, new Condition.EnemyHasStatus(StatusType.POISON, 2));
        TriggeredEffect.Check enemyDebuffs = EffectInterpreter.condition(source, new Condition.EnemyDebuffCountAtLeast(5));

        own.hero().takePiercingDamage(5);
        enemy.hero().statuses().add(StatusType.POISON, 1);
        enemy.hero().statuses().add(StatusType.BLIND, 3);
        enemy.hero().statuses().add(StatusType.HASTE, 9);
        assertThat(hpBelowHalf.holds(rng, own, enemy, key)).isFalse();
        assertThat(enemyPoisoned.holds(rng, own, enemy, key)).isFalse();
        assertThat(enemyDebuffs.holds(rng, own, enemy, key)).isFalse();

        own.hero().takePiercingDamage(1);
        enemy.hero().statuses().add(StatusType.POISON, 1);
        assertThat(hpBelowHalf.holds(rng, own, enemy, key)).isTrue();
        assertThat(enemyPoisoned.holds(rng, own, enemy, key)).isTrue();
        assertThat(enemyDebuffs.holds(rng, own, enemy, key)).isTrue();
    }

    @Test
    void gdd63_passiveCritBonusRaisesTheItemCritThreshold() {
        Effect crit = effect(new Trigger.Passive(), new Action.CritBonus(ModifierTarget.THIS_ITEM, new Permille(1_000), false));
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, item("duster01", "FEATHER_DUSTER", 0, 0, crit)), empty(HUGE_HP));

        assertThat(eventsOf(AttackResolved.class, events)).isNotEmpty().allMatch(AttackResolved::isCrit);
    }

    @Test
    void d5_divineShieldAbsorbsAWholeQualifyingHitAndEmitsItsChangeBeforeAttackResolved() {
        Effect shield = effect(new Trigger.BattleStart(), new Action.DivineShield(1, 1));
        Loadout right = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, shield));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)), right);

        assertThat(eventsOf(DivineShieldChanged.class, events)).containsExactly(
                new DivineShieldChanged(Tick.START, Side.RIGHT, 1, 1),
                new DivineShieldChanged(new Tick(DUSTER_FIRST_TICK), Side.RIGHT, -1, 0));
        int broken = indexOf(events, event -> event instanceof DivineShieldChanged changed && changed.delta() == -1);
        AttackResolved absorbed = (AttackResolved) events.get(broken + 1);
        assertThat(absorbed.divineShieldBroken()).isTrue();
        assertThat(absorbed.blockAbsorbed() + absorbed.hpLost()).isZero();
        assertThat(eventsOf(AttackResolved.class, events).get(1).divineShieldBroken()).isFalse();
    }

    @Test
    void d5_aDivineShieldChargeIgnoresHitsBelowItsMinDamage() {
        Effect shield = effect(new Trigger.BattleStart(), new Action.DivineShield(1, 99));
        Loadout right = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, shield));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)), right);

        assertThat(eventsOf(DivineShieldChanged.class, events)).hasSize(1);
        assertThat(eventsOf(AttackResolved.class, events)).noneMatch(AttackResolved::divineShieldBroken);
    }

    @Test
    void d5_freezeItemStopsTheMostExpensiveEnemyCooldownItemUntilUntilTick() {
        Effect freeze = effect(new Trigger.BattleStart(), new Action.FreezeItem(FreezeSelector.MOST_EXPENSIVE_ENEMY_ITEM, new Millis(1_000)));
        Loadout left = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, freeze));
        Loadout right = loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), placed("elgato01", "EL_GATO", 1, 0));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, right);

        assertThat(eventsOf(ItemFrozen.class, events)).containsExactly(new ItemFrozen(Tick.START, Side.RIGHT, new InstanceId("elgato01"), 10));
        assertThat(firstTriggerTick("elgato01", events)).isEqualTo(21 + 9);
        assertThat(firstTriggerTick("duster01", events)).isEqualTo(DUSTER_FIRST_TICK);
    }

    @Test
    void d5_freezeStaminaStopsStepOneRegenUntilUntilTick() {
        HeroState hero = new HeroState(new Hp(10));
        hero.pay(new MilliStamina(1_000));

        assertThat(hero.freezeStaminaUntil(3)).isEqualTo(3);
        assertThat(hero.freezeStaminaUntil(2)).isEqualTo(3);
        hero.regenerateStamina(new Tick(2));
        assertThat(hero.milliStamina().value()).isEqualTo(4_000);
        hero.regenerateStamina(new Tick(3));
        assertThat(hero.milliStamina().value()).isEqualTo(4_100);
    }

    @Test
    void gdd63_stealStatusMovesOneBuffStackPerLoopFromTheEnemy() {
        Effect haste = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.HASTE, 2, Optional.empty()));
        Effect steal = effect(new Trigger.BattleStart(), new Action.StealStatus(3));
        Loadout left = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, steal));
        Loadout right = loadout(HUGE_HP, item("mask0002", "MEDICAL_MASK", 0, 0, haste));

        List<BattleEvent> events = simulate(RIGHT_FIRST_SEED, left, right);

        assertThat(eventsOf(StatusChanged.class, events)).filteredOn(changed -> changed.statusType() == StatusType.HASTE).containsExactly(
                new StatusChanged(Tick.START, Side.RIGHT, StatusType.HASTE, 2, 2, Optional.of(new InstanceId("mask0002"))),
                new StatusChanged(Tick.START, Side.RIGHT, StatusType.HASTE, -1, 1, Optional.of(new InstanceId("mask0001"))),
                new StatusChanged(Tick.START, Side.LEFT, StatusType.HASTE, 1, 1, Optional.of(new InstanceId("mask0001"))),
                new StatusChanged(Tick.START, Side.RIGHT, StatusType.HASTE, -1, 0, Optional.of(new InstanceId("mask0001"))),
                new StatusChanged(Tick.START, Side.LEFT, StatusType.HASTE, 1, 2, Optional.of(new InstanceId("mask0001"))));
    }

    @Test
    void gdd63_retriggerRunsAStarLinkedItemsActivationWithoutStaminaOrProgress() {
        Effect retrigger = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.Retrigger(1));
        Loadout left = loadout(HUGE_HP, item("bongo001", "BONGO_CAT", 0, 0, retrigger), placed("elgato01", "EL_GATO", 0, 1));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));

        List<ItemTriggered> atTen = eventsOf(ItemTriggered.class, events).stream().filter(triggered -> triggered.tick().value() == 10).toList();
        assertThat(atTen).extracting(triggered -> triggered.itemInstanceId().value()).containsExactly("bongo001", "elgato01");
        assertThat(atTen.get(1).milliStaminaAfter().value()).isEqualTo(5_000);
        assertThat(triggerTicks("elgato01", events)).startsWith(10, 20, 20);
    }

    @Test
    void gdd63_reviveBringsADownedHeroBackOnceAtItsHpPermille() {
        Effect revive = effect(new Trigger.Passive(), new Action.Revive(new Permille(200)));
        Loadout right = loadout(5, item("mask0001", "MEDICAL_MASK", 0, 0, revive));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0)), right);

        HeroRevived revived = eventsOf(HeroRevived.class, events).getFirst();
        assertThat(eventsOf(HeroRevived.class, events)).hasSize(1);
        assertThat(revived).isEqualTo(new HeroRevived(revived.tick(), Side.RIGHT, new InstanceId("mask0001"), new Hp(1)));
        assertThat(events.get(events.indexOf(revived) - 1)).isInstanceOf(AttackResolved.class);
        assertThat(events.getLast().tick().value()).isGreaterThan(revived.tick().value());
        assertThat(((BattleEnded) events.getLast()).winner()).isEqualTo(BattleWinner.LEFT);
    }

    @Test
    void gdd63_aSpeedModifierWithDurationOnlySpeedsTheTicksItCovers() {
        Action.SpeedModifier timed = new Action.SpeedModifier(ModifierTarget.THIS_ITEM, List.of(), new Permille(1_000), false, Optional.of(new Millis(500)));
        Action.SpeedModifier lasting = new Action.SpeedModifier(ModifierTarget.THIS_ITEM, List.of(), new Permille(1_000), false, Optional.empty());

        List<BattleEvent> withTimed = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, item("duster01", "FEATHER_DUSTER", 0, 0, effect(new Trigger.BattleStart(), timed))), empty(HUGE_HP));
        List<BattleEvent> withLasting = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, item("duster01", "FEATHER_DUSTER", 0, 0, effect(new Trigger.BattleStart(), lasting))), empty(HUGE_HP));

        assertThat(firstTriggerTick("duster01", withTimed)).isEqualTo(DUSTER_FIRST_TICK - 5);
        assertThat(firstTriggerTick("duster01", withLasting)).isEqualTo(DUSTER_FIRST_TICK / 2);
    }

    @Test
    void gdd63_cannotMissStillDrawsAccuracyButAlwaysLands() {
        Effect blind = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.BLIND, 20, Optional.empty()));
        Effect sureShot = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.Damage(1, 1, Delivery.RANGED, Optional.empty(), true));
        Loadout left = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, blind, sureShot));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));

        assertThat(eventsOf(AttackResolved.class, events)).hasSizeGreaterThan(10).noneMatch(AttackResolved::isMissed);
    }

    @Test
    void gdd63_bagDamageRunsTheHitChainWithoutEmpowerAndIsCreditedToNoItem() {
        Effect empower = effect(new Trigger.BattleStart(), new Action.GainStatus(StatusType.EMPOWER, 50, Optional.empty()));
        Effect shot = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.Damage(2, 2, Delivery.MELEE, Optional.empty(), false));
        Loadout left = loadout(List.of(bagWith("LEATHER_POUCH", "pouch001", 0, 0, shot)), item("mask0001", "MEDICAL_MASK", 0, 0, empower));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));

        AttackResolved first = eventsOf(AttackResolved.class, events).getFirst();
        assertThat(first.itemInstanceId()).isEqualTo(new InstanceId("pouch001"));
        assertThat(first.rawDamage()).isEqualTo(2);
        assertThat(((BattleEnded) events.getLast()).combatStatsSummary().left()).allMatch(stats -> stats.damageDealt() == 0);
    }

    @Test
    void gdd63_aCounterHitResolvesBeforeTheHitItAnswersAndTriggersNoCounterOfItsOwn() {
        Effect counter = effect(new Trigger.OnHitTaken(false), new Action.Damage(5, 5, Delivery.RANGED, Optional.empty(), true));
        Loadout left = loadout(HUGE_HP, placed("duster01", "FEATHER_DUSTER", 0, 0), item("mask0001", "MEDICAL_MASK", 1, 0, counter));
        Loadout right = loadout(HUGE_HP, item("mask0002", "MEDICAL_MASK", 0, 0, counter));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, right);

        List<BattleEvent> firstHit = events.stream().filter(event -> event.tick().value() == DUSTER_FIRST_TICK).toList();
        assertThat(firstHit).hasSize(4);
        assertThat(firstHit.get(0)).isInstanceOf(ItemTriggered.class);
        assertThat(((ItemTriggered) firstHit.get(1)).itemInstanceId()).isEqualTo(new InstanceId("mask0002"));
        assertThat(((AttackResolved) firstHit.get(2)).itemInstanceId()).isEqualTo(new InstanceId("mask0002"));
        assertThat(((AttackResolved) firstHit.get(3)).itemInstanceId()).isEqualTo(new InstanceId("duster01"));
    }

    @Test
    void gdd63_triggeredReduceIncomingStatusAppliesFromWhenItRuns() {
        Effect immune = effect(new Trigger.BattleStart(), new Action.ReduceIncomingStatus(List.of(StatusType.BURN), new Permille(1_000)));
        Effect burn = effect(new Trigger.EveryMs(EVERY_SECOND), new Action.ApplyStatus(StatusType.BURN, 2));
        Loadout left = loadout(HUGE_HP, item("mask0001", "MEDICAL_MASK", 0, 0, burn));
        Loadout right = loadout(HUGE_HP, item("mask0002", "MEDICAL_MASK", 0, 0, immune));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, right);

        assertThat(eventsOf(StatusChanged.class, events)).noneMatch(changed -> changed.statusType() == StatusType.BURN);
    }

    @Test
    void gdd1_3_damageBonusPerGoldHeldUsesTheLoadoutGold() {
        Effect perGold = effect(new Trigger.Passive(),
                new Action.DamageBonus(ModifierTarget.THIS_ITEM, List.of(), 2, new Action.DamageBonus.PerGoldHeld(10)));
        PlacedItem duster = item("duster01", "FEATHER_DUSTER", 0, 0, perGold);

        int poor = eventsOf(AttackResolved.class, simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, duster), empty(HUGE_HP))).getFirst().rawDamage();
        int rich = eventsOf(AttackResolved.class,
                simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, duster).withGoldHeld(29), empty(HUGE_HP))).getFirst().rawDamage();

        assertThat(rich - poor).isEqualTo(4);
    }

    @Test
    void a2_aStarTagModifierOnStarTargetsReachesOnlyTheGrantedTarget() {
        Effect weaponSpeed = new Effect(new Trigger.Passive(), List.of(), Optional.of(Tag.WEAPON),
                List.of(new Action.SpeedModifier(ModifierTarget.STAR_TARGETS, List.of(), new Permille(150), false, Optional.empty())));
        Loadout left = loadout(HUGE_HP,
                placed("duster01", "FEATHER_DUSTER", 0, 0),
                item("gem00001", "RUBY_GEM", 1, 0, weaponSpeed),
                placed("duster02", "FEATHER_DUSTER", 2, 0));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, left, empty(HUGE_HP));

        assertThat(firstTriggerTick("duster01", events)).isEqualTo(14);
        assertThat(firstTriggerTick("duster02", events)).isEqualTo(14);
    }

    private static Effect effect(Trigger trigger, Action action) {
        return new Effect(trigger, List.of(), Optional.empty(), List.of(action));
    }

    private static PlacedItem item(String id, String code, int x, int y, Effect... extra) {
        return new PlacedItem(new InstanceId(id), withExtraEffects(code, extra), Rotation.R0, new Cell(x, y));
    }

    private static PlacedBag bagWith(String code, String id, int x, int y, Effect effect) {
        Bag base = bagAt(id, code, x, y).bag();
        Bag custom = new Bag(base.code(), base.name(), base.rarity(), base.classPool(), base.price(), base.shopEligible(),
                base.sellable(), base.movable(), base.cells(), List.of(effect));
        return new PlacedBag(new InstanceId(id), custom, Rotation.R0, new Cell(x, y));
    }

    private static int indexOf(List<BattleEvent> events, Predicate<BattleEvent> match) {
        for (int index = 0; index < events.size(); index++) {
            if (match.test(events.get(index))) {
                return index;
            }
        }
        throw new AssertionError("no matching event");
    }

    private static int firstTriggerTick(String instanceId, List<BattleEvent> events) {
        return triggerTicks(instanceId, events).getFirst();
    }

    private static List<Integer> triggerTicks(String instanceId, List<BattleEvent> events) {
        return eventsOf(ItemTriggered.class, events).stream()
                .filter(triggered -> triggered.itemInstanceId().value().equals(instanceId) && triggered.tick().value() > 0)
                .map(triggered -> triggered.tick().value())
                .toList();
    }
}
