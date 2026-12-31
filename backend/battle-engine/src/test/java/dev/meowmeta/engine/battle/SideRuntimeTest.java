package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.bag;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.FreezeSelector;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class SideRuntimeTest {
    private static final FoodCombo FOOD_COMBO = new FoodCombo(CATALOG.rules().foodCombo());
    private static final Action.GainStatus GAIN_BLOCK = new Action.GainStatus(StatusType.BLOCK, 1, Optional.empty());
    private static final Action.Damage DAMAGE = new Action.Damage(1, 2, Delivery.MELEE, Optional.empty(), false);

    static Stream<Arguments> effectsBeyondAppendixA() {
        return Stream.of(
                Arguments.of("ON_HP_BELOW trigger", effect(new Trigger.OnHpBelow(new Permille(500)), GAIN_BLOCK)),
                Arguments.of("ON_FATIGUE_START trigger", effect(new Trigger.OnFatigueStart(), GAIN_BLOCK)),
                Arguments.of("HP_BELOW condition", new Effect(new Trigger.EveryMs(new Millis(1_000)),
                        List.of(new Condition.HpBelow(new Permille(500))), Optional.empty(), List.of(GAIN_BLOCK))),
                Arguments.of("ENEMY_HAS_STATUS condition", new Effect(new Trigger.EveryMs(new Millis(1_000)),
                        List.of(new Condition.EnemyHasStatus(StatusType.BLOCK, 1)), Optional.empty(), List.of(GAIN_BLOCK))),
                Arguments.of("ENEMY_DEBUFF_COUNT_AT_LEAST condition", new Effect(new Trigger.EveryMs(new Millis(1_000)),
                        List.of(new Condition.EnemyDebuffCountAtLeast(1)), Optional.empty(), List.of(GAIN_BLOCK))),
                Arguments.of("DIVINE_SHIELD under BATTLE_START", effect(new Trigger.BattleStart(), new Action.DivineShield(1, 5))),
                Arguments.of("INCOMING_CRIT_REDUCTION under EVERY_MS",
                        effect(new Trigger.EveryMs(new Millis(1_000)), new Action.IncomingCritReduction(new Permille(100)))),
                Arguments.of("NEGATE_INCOMING_STATUS under BATTLE_START",
                        effect(new Trigger.BattleStart(), new Action.NegateIncomingStatus(List.of(StatusType.BURN), 2))),
                Arguments.of("REDUCE_INCOMING_STATUS under BATTLE_START",
                        effect(new Trigger.BattleStart(), new Action.ReduceIncomingStatus(List.of(StatusType.BLIND), new Permille(500)))),
                Arguments.of("CRIT_BONUS under BATTLE_START",
                        effect(new Trigger.BattleStart(), new Action.CritBonus(ModifierTarget.STAR_TARGETS, new Permille(100), false))),
                Arguments.of("STAR_EFFECT_AMPLIFY under BATTLE_START",
                        effect(new Trigger.BattleStart(), new Action.StarEffectAmplify(ModifierTarget.STAR_TARGETS, new Permille(100)))),
                Arguments.of("SPEED_MODIFIER with durationMs", effect(new Trigger.EveryMs(new Millis(1_000)),
                        new Action.SpeedModifier(ModifierTarget.STAR_TARGETS, List.of(), new Permille(100), false, Optional.of(new Millis(500))))),
                Arguments.of("FREEZE_ITEM", effect(new Trigger.EveryMs(new Millis(1_000)),
                        new Action.FreezeItem(FreezeSelector.RANDOM_ENEMY_ITEM, new Millis(500)))),
                Arguments.of("FREEZE_STAMINA", effect(new Trigger.EveryMs(new Millis(1_000)), new Action.FreezeStamina(new Millis(500)))),
                Arguments.of("STEAL_STATUS", effect(new Trigger.EveryMs(new Millis(1_000)), new Action.StealStatus(1))),
                Arguments.of("RETRIGGER", effect(new Trigger.EveryMs(new Millis(1_000)), new Action.Retrigger(1))),
                Arguments.of("REVIVE under PASSIVE", effect(new Trigger.Passive(), new Action.Revive(new Permille(200)))),
                Arguments.of("DAMAGE with cannotMiss", effect(new Trigger.BattleStart(),
                        new Action.Damage(1, 2, Delivery.MELEE, Optional.empty(), true))),
                Arguments.of("DAMAGE under EVERY_MS", effect(new Trigger.EveryMs(new Millis(1_000)), DAMAGE)));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("effectsBeyondAppendixA")
    void gdd63_anItemEffectBeyondAppendixABuildsASideAndBattlesToTheEnd(String label, Effect effect) {
        Loadout loadout = loadout(HUGE_HP, new PlacedItem(new InstanceId("custom01"), itemWith(effect), Rotation.R0, new Cell(0, 0)),
                placed("duster01", "FEATHER_DUSTER", 2, 0));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout, loadout);

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("effectsBeyondAppendixA")
    void gdd63_aBagEffectBeyondAppendixABuildsASideAndBattlesToTheEnd(String label, Effect effect) {
        Loadout loadout = Loadout.of(ClassCode.TECH, new Hp(HUGE_HP), List.of(bagWith(effect)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout, loadout);

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    @Test
    void gdd63_shopEffectsAreLeftOutOfTheBattleWithoutError() {
        List<BattleEvent> events = simulate(LEFT_FIRST_SEED,
                loadout(HUGE_HP, placed("piggy001", "PIGGY_BANK", 0, 0), placed("beluga01", "BELUGA", 2, 0)),
                empty(HUGE_HP));

        assertThat(BattleFixtures.eventsOf(ItemTriggered.class, events))
                .allMatch(triggered -> triggered.itemInstanceId().equals(new InstanceId("beluga01")));
        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    static Stream<Item> catalogItems() {
        return CATALOG.items().stream();
    }

    @ParameterizedTest
    @MethodSource("catalogItems")
    void gdd63_everyCatalogItemBuildsASideAndBattlesToTheEnd(Item catalogItem) {
        PlacedItem placed = new PlacedItem(new InstanceId("catitem1"), catalogItem, Rotation.R0, catalogItem.cells().anchor());

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed), loadout(HUGE_HP, placed));

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    static Stream<Bag> catalogBags() {
        return CATALOG.bags().stream();
    }

    @ParameterizedTest
    @MethodSource("catalogBags")
    void gdd63_everyCatalogBagBuildsASideAndBattlesToTheEnd(Bag catalogBag) {
        Loadout loadout = Loadout.of(ClassCode.TECH, new Hp(HUGE_HP),
                List.of(new PlacedBag(new InstanceId("catbag01"), catalogBag, Rotation.R0, new Cell(0, 0))), List.of());

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout, loadout);

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    private static Effect effect(Trigger trigger, Action action) {
        return new Effect(trigger, List.of(), Optional.empty(), List.of(action));
    }

    private static Item itemWith(Effect effect) {
        Item base = item("POT_LID_SHIELD");
        return new Item(base.code(), base.name(), base.tags(), base.rarity(), base.classPool(), base.price(), base.shopEligible(), base.onSaleEligible(),
                base.sellRefund(), base.cells(), base.starSlots(), base.cooldown(), base.staminaCost(), base.critBonus(), List.of(effect));
    }

    private static PlacedBag bagWith(Effect effect) {
        Bag base = bag("LEATHER_POUCH");
        Bag custom = new Bag(base.code(), base.name(), base.rarity(), base.classPool(), base.price(), base.shopEligible(),
                base.sellable(), base.movable(), base.cells(), List.of(effect));
        return new PlacedBag(new InstanceId("custbag1"), custom, Rotation.R0, new Cell(0, 0));
    }
}
