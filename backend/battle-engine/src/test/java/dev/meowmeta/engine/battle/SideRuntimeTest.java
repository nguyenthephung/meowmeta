package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.bag;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.MVP;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.Millis;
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
    private static final FoodCombo FOOD_COMBO = new FoodCombo(MVP.rules().foodCombo());
    private static final Action.GainStatus GAIN_BLOCK = new Action.GainStatus(StatusType.BLOCK, 1);
    private static final Action.Damage DAMAGE = new Action.Damage(1, 2, Delivery.MELEE, Optional.empty(), false);

    static Stream<Arguments> effectsOutsideTheMvpSet() {
        return Stream.of(
                Arguments.of("ON_HP_BELOW trigger", effect(new Trigger.OnHpBelow(new Permille(500)), GAIN_BLOCK)),
                Arguments.of("ON_FATIGUE_START trigger", effect(new Trigger.OnFatigueStart(), GAIN_BLOCK)),
                Arguments.of("HP_BELOW condition", new Effect(new Trigger.BattleStart(),
                        List.of(new Condition.HpBelow(new Permille(500))), Optional.empty(), List.of(GAIN_BLOCK))),
                Arguments.of("ENEMY_HAS_STATUS condition", new Effect(new Trigger.BattleStart(),
                        List.of(new Condition.EnemyHasStatus(StatusType.POISON, 1)), Optional.empty(), List.of(GAIN_BLOCK))),
                Arguments.of("condition on PASSIVE", new Effect(new Trigger.Passive(),
                        List.of(new Condition.Chance(new Permille(500))), Optional.empty(),
                        List.of(new Action.IncomingCritReduction(new Permille(100))))),
                Arguments.of("GAIN_STATUS under PASSIVE", effect(new Trigger.Passive(), GAIN_BLOCK)),
                Arguments.of("DIVINE_SHIELD under BATTLE_START", effect(new Trigger.BattleStart(), new Action.DivineShield(1, 5))),
                Arguments.of("INCOMING_CRIT_REDUCTION under EVERY_MS",
                        effect(new Trigger.EveryMs(new Millis(1_000)), new Action.IncomingCritReduction(new Permille(100)))),
                Arguments.of("DAMAGE with cannotMiss", effect(new Trigger.BattleStart(),
                        new Action.Damage(1, 2, Delivery.MELEE, Optional.empty(), true))));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("effectsOutsideTheMvpSet")
    void gdd63_anItemEffectOutsideTheMvpSetIsRejectedWhenTheSideIsBuilt(String label, Effect effect) {
        Loadout loadout = loadout(HUGE_HP, new PlacedItem(new InstanceId("custom01"), itemWith(effect), Rotation.R0, new Cell(0, 0)));

        assertThatThrownBy(() -> SideRuntime.of(Side.LEFT, loadout, FOOD_COMBO))
                .isInstanceOf(UnsupportedOperationException.class)
                .hasMessageContaining("Phase 2 MVP");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("effectsOutsideTheMvpSet")
    void gdd63_aBagEffectOutsideTheMvpSetIsRejectedWhenTheSideIsBuilt(String label, Effect effect) {
        Loadout loadout = Loadout.of(ClassCode.TECH, new Hp(HUGE_HP), List.of(bagWith(effect)), List.of());

        assertThatThrownBy(() -> SideRuntime.of(Side.LEFT, loadout, FOOD_COMBO))
                .isInstanceOf(UnsupportedOperationException.class)
                .hasMessageContaining("Phase 2 MVP");
    }

    @Test
    void gdd63_damageFromABagIsRejectedWhenTheSideIsBuilt() {
        Loadout loadout = Loadout.of(ClassCode.TECH, new Hp(HUGE_HP), List.of(bagWith(effect(new Trigger.BattleStart(), DAMAGE))), List.of());

        assertThatThrownBy(() -> SideRuntime.of(Side.LEFT, loadout, FOOD_COMBO))
                .isInstanceOf(UnsupportedOperationException.class)
                .hasMessageContaining("Phase 2 MVP");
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

    static Stream<Item> mvpItems() {
        return MVP.items().stream();
    }

    @ParameterizedTest
    @MethodSource("mvpItems")
    void d4_everyMvpItemBuildsASideAndBattlesToTheEnd(Item mvpItem) {
        PlacedItem placed = new PlacedItem(new InstanceId("mvpitem1"), mvpItem, Rotation.R0, new Cell(0, 0));

        List<BattleEvent> events = simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, placed), loadout(HUGE_HP, placed));

        assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
    }

    static Stream<Bag> mvpBags() {
        return MVP.bags().stream();
    }

    @ParameterizedTest
    @MethodSource("mvpBags")
    void d4_everyMvpBagBuildsASideAndBattlesToTheEnd(Bag mvpBag) {
        Loadout loadout = Loadout.of(ClassCode.TECH, new Hp(HUGE_HP),
                List.of(new PlacedBag(new InstanceId("mvpbag01"), mvpBag, Rotation.R0, new Cell(0, 0))), List.of());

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
