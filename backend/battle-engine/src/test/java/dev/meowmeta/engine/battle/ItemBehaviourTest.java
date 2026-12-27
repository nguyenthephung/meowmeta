package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.HUGE_HP;
import static dev.meowmeta.engine.battle.BattleFixtures.LEFT_FIRST_SEED;
import static dev.meowmeta.engine.battle.BattleFixtures.atTick;
import static dev.meowmeta.engine.battle.BattleFixtures.empty;
import static dev.meowmeta.engine.battle.BattleFixtures.eventsOf;
import static dev.meowmeta.engine.battle.BattleFixtures.fatigueFrom;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.simulate;
import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.DivineShieldChanged;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.HeroHealed;
import dev.meowmeta.engine.event.HeroRevived;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaChanged;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class ItemBehaviourTest {
    private static final FoodCombo FOOD_COMBO = new FoodCombo(CATALOG.rules().foodCombo());
    private static final Map<String, Runnable> CASES = cases();

    @Test
    void t1_everyCatalogItemCodeHasExactlyOneBehaviourCase() {
        assertThat(CASES.keySet()).containsExactlyInAnyOrderElementsOf(CATALOG.items().stream().map(item -> item.code().value()).toList());
    }

    static Stream<Arguments> behaviours() {
        return CASES.entrySet().stream().map(entry -> Arguments.of(entry.getKey(), entry.getValue()));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("behaviours")
    void t1_itemBehavesAsItsCatalogEffectsSay(String code, Runnable behaviour) {
        behaviour.run();
    }

    private static Map<String, Runnable> cases() {
        Map<String, Runnable> cases = new LinkedHashMap<>();
        cases.put("POP_CAT", () -> {
            AttackResolved first = firstAttack("popcat01", solo(placed("popcat01", "POP_CAT", 0, 0)));
            assertThat(first.tick()).isEqualTo(new Tick(20));
            assertThat(first.rawDamage()).isBetween(3, 5);
        });
        cases.put("BIRD_EYE_CHILI", () -> assertThat(atTick(30, solo(placed("chili001", "BIRD_EYE_CHILI", 0, 0)))).contains(
                changed(30, Side.RIGHT, StatusType.BURN, 2, 2, "chili001"),
                changed(30, Side.LEFT, StatusType.HASTE, 1, 1, "chili001")));
        cases.put("HONEYCOMB_SANDAL", () -> {
            List<BattleEvent> events = solo(placed("sandal01", "HONEYCOMB_SANDAL", 0, 0));
            assertThat(firstAttack("sandal01", events).tick()).isEqualTo(new Tick(19));
            List<StatusChanged> blinds = changes(events, Side.RIGHT, StatusType.BLIND);
            assertThat(blinds).isNotEmpty().allSatisfy(blind -> assertThat(events.get(events.indexOf(blind) - 1))
                    .isInstanceOfSatisfying(AttackResolved.class, attack -> assertThat(attack.isMissed()).isFalse()));
        });
        cases.put("RUBY_GEM", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("ruby0001", "RUBY_GEM", 1, 0),
                    placed("mask0001", "MEDICAL_MASK", 2, 0));
            assertThat(changes(events, Side.RIGHT, StatusType.BURN).getFirst().sourceItemId()).contains(id("ruby0001"));
            assertThat(eventsOf(HeroHealed.class, events)).anyMatch(heal -> heal.sourceItemId().equals(id("ruby0001")) && heal.tick().value() == 40);
        });
        cases.put("BELUGA", () -> {
            List<BattleEvent> events = solo(placed("beluga01", "BELUGA", 0, 0));
            assertThat(firstAttack("beluga01", events).rawDamage()).isBetween(10, 13);
            assertThat(atTick(35, events)).contains(changed(35, Side.LEFT, StatusType.LUCK, 2, 2, "beluga01"),
                    changed(35, Side.LEFT, StatusType.BLOCK, 3, 3, "beluga01"));
        });
        cases.put("PIGGY_BANK", () -> {
            Loadout piggy = loadout(HUGE_HP, placed("piggy001", "PIGGY_BANK", 0, 0));
            assertThat(ShopGoldEffects.shopStart(piggy)).isEqualTo(1);
            assertThat(eventsOf(ItemTriggered.class, simulate(LEFT_FIRST_SEED, piggy, empty(HUGE_HP)))).isEmpty();
        });
        cases.put("FOUR_LEAF_CLOVER", () -> {
            Loadout clover = loadout(HUGE_HP, placed("clover01", "FOUR_LEAF_CLOVER", 0, 0));
            assertThat(ShopGoldEffects.onSaleBonus(clover)).isEqualTo(new Permille(100));
            assertThat(atTick(0, simulate(LEFT_FIRST_SEED, clover, empty(HUGE_HP)))).contains(changed(0, Side.LEFT, StatusType.LUCK, 2, 2, "clover01"));
        });
        cases.put("MOTORBIKE_HELMET", () -> {
            assertThat(atTick(0, solo(placed("helmet01", "MOTORBIKE_HELMET", 0, 0)))).contains(changed(0, Side.LEFT, StatusType.BLOCK, 12, 12, "helmet01"));
            assertThat(side(placed("helmet01", "MOTORBIKE_HELMET", 0, 0)).defense().critReduction()).isEqualTo(new Permille(200));
        });
        cases.put("CARDBOARD_ARMOR", () -> {
            List<BattleEvent> events = versus(List.of(placed("carton01", "CARDBOARD_ARMOR", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 16, 16, "carton01"));
            assertThat(changes(events, Side.LEFT, StatusType.THORNS)).singleElement().satisfies(thorns -> {
                assertThat(thorns.delta()).isEqualTo(3);
                assertThat(thorns.sourceItemId()).contains(id("carton01"));
            });
        });
        cases.put("BANANA_CAT", () -> assertThat(atTick(28, solo(placed("banana01", "BANANA_CAT", 0, 0)))).contains(
                new HeroHealed(new Tick(28), Side.LEFT, id("banana01"), 3, 0),
                changed(28, Side.RIGHT, StatusType.POISON, 1, 1, "banana01")));
        cases.put("EMERALD_GEM", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("emerald1", "EMERALD_GEM", 1, 0));
            assertThat(changes(events, Side.RIGHT, StatusType.POISON).getFirst().sourceItemId()).contains(id("emerald1"));
            assertThat(side(placed("emerald1", "EMERALD_GEM", 1, 0), placed("helmet01", "MOTORBIKE_HELMET", 2, 0))
                    .defense().landingStacks(StatusType.POISON, 5)).isEqualTo(4);
        });
        cases.put("FEATHER_DUSTER", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0));
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(16));
            assertThat(changes(events, Side.LEFT, StatusType.HASTE).getFirst().tick()).isEqualTo(triggerTicks("duster01", events).get(1));
        });
        cases.put("POWER_BANK", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("powerbk1", "POWER_BANK", 1, 0));
            assertThat(triggerTicks("powerbk1", events)).startsWith(new Tick(30), new Tick(60));
            assertThat(attacks("duster01", events)).filteredOn(attack -> attack.tick().value() > 60).allMatch(attack -> attack.rawDamage() >= 5);
        });
        cases.put("MEDICAL_MASK", () -> {
            List<BattleEvent> events = versus(List.of(placed("mask0001", "MEDICAL_MASK", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 4, 4, "mask0001"));
            assertThat(changes(events, Side.LEFT, StatusType.BLIND).getFirst().tick()).isEqualTo(new Tick(64));
        });
        cases.put("HUH_CAT", () -> assertThat(atTick(32,
                versus(List.of(placed("huhcat01", "HUH_CAT", 0, 0)), List.of(placed("clover01", "FOUR_LEAF_CLOVER", 0, 0))))).contains(
                changed(32, Side.RIGHT, StatusType.BLIND, 2, 2, "huhcat01"),
                changed(32, Side.RIGHT, StatusType.COLD, 2, 2, "huhcat01"),
                changed(32, Side.RIGHT, StatusType.LUCK, -2, 0, "huhcat01")));
        cases.put("DRIED_FISH", () -> assertThat(atTick(50, solo(placed("fish0001", "DRIED_FISH", 0, 0)))).contains(
                changed(50, Side.LEFT, StatusType.EMPOWER, 1, 1, "fish0001"),
                new HeroHealed(new Tick(50), Side.LEFT, id("fish0001"), 2, 0)));
        cases.put("EL_GATO", () -> {
            List<BattleEvent> events = solo(placed("elgato01", "EL_GATO", 0, 0));
            assertThat(firstAttack("elgato01", events).rawDamage()).isBetween(6, 9);
            assertThat(atTick(21, events)).contains(changed(21, Side.LEFT, StatusType.VAMPIRISM, 1, 1, "elgato01"),
                    changed(21, Side.LEFT, StatusType.LUCK, 1, 1, "elgato01"));
        });
        cases.put("BUBBLE_MILK_TEA", () -> assertThat(atTick(40, solo(placed("milktea1", "BUBBLE_MILK_TEA", 0, 0)))).contains(
                new HeroHealed(new Tick(40), Side.LEFT, id("milktea1"), 4, 0),
                changed(40, Side.LEFT, StatusType.REGEN, 1, 1, "milktea1")));
        cases.put("POT_LID_SHIELD", () -> {
            List<BattleEvent> events = versus(List.of(placed("potlid01", "POT_LID_SHIELD", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));
            List<ItemTriggered> lids = eventsOf(ItemTriggered.class, events).stream().filter(triggered -> triggered.itemInstanceId().equals(id("potlid01"))).toList();
            assertThat(lids).isNotEmpty().allSatisfy(lid -> assertThat(events.get(events.indexOf(lid) + 1))
                    .isInstanceOfSatisfying(StaminaChanged.class, drain -> assertThat(drain.side()).isEqualTo(Side.RIGHT)));
        });
        cases.put("BONGO_CAT", () -> {
            List<BattleEvent> events = solo(placed("bongo001", "BONGO_CAT", 0, 0), placed("elgato01", "EL_GATO", 0, 1));
            assertThat(firstAttack("elgato01", events).tick()).isEqualTo(new Tick(20));
            assertThat(firstAttack("elgato01", events).rawDamage()).isBetween(7, 10);
        });
        cases.put("PIXEL_PIG_SPEAR", () -> {
            AttackResolved first = firstAttack("spear001",
                    versus(List.of(placed("spear001", "PIXEL_PIG_SPEAR", 0, 0)), List.of(placed("helmet01", "MOTORBIKE_HELMET", 0, 0))));
            assertThat(first.blockAbsorbed()).isEqualTo(6);
            assertThat(first.hpLost()).isEqualTo(first.rawDamage() - 6);
        });
        cases.put("POP_CAT_FLAMETHROWER", () -> {
            List<BattleEvent> events = solo(placed("flame001", "POP_CAT_FLAMETHROWER", 0, 0));
            assertThat(firstAttack("flame001", events).rawDamage()).isBetween(6, 8);
            assertThat(atTick(18, events)).contains(changed(18, Side.RIGHT, StatusType.BURN, 3, 3, "flame001"));
        });
        cases.put("SACRED_FLAME_SANDAL", () -> {
            List<BattleEvent> events = versus(List.of(placed("sacred01", "SACRED_FLAME_SANDAL", 0, 0)), List.of(placed("spiked01", "SPIKED_HELMET", 0, 0)));
            AttackResolved first = firstAttack("sacred01", events);
            int at = events.indexOf(first);
            assertThat(events.get(at + 1)).isEqualTo(changed(18, Side.RIGHT, StatusType.BURN, 3, 3, "sacred01"));
            assertThat(events.get(at + 2)).isEqualTo(changed(18, Side.RIGHT, StatusType.BLOCK, -2, 28 - first.blockAbsorbed() - 2, "sacred01"));
        });
        cases.put("TYCOON_BELUGA", () -> {
            Loadout tycoon = loadout(HUGE_HP, placed("tycoon01", "TYCOON_BELUGA", 0, 0));
            assertThat(ShopGoldEffects.shopStart(tycoon)).isEqualTo(3);
            assertThat(atTick(0, simulate(LEFT_FIRST_SEED, tycoon, empty(HUGE_HP)))).contains(
                    changed(0, Side.LEFT, StatusType.LUCK, 4, 4, "tycoon01"), changed(0, Side.LEFT, StatusType.BLOCK, 10, 10, "tycoon01"));
        });
        cases.put("SPIKED_HELMET", () -> {
            assertThat(atTick(0, solo(placed("spiked01", "SPIKED_HELMET", 0, 0)))).contains(
                    changed(0, Side.LEFT, StatusType.BLOCK, 28, 28, "spiked01"), changed(0, Side.LEFT, StatusType.THORNS, 4, 4, "spiked01"));
            assertThat(side(placed("spiked01", "SPIKED_HELMET", 0, 0)).defense().critReduction()).isEqualTo(new Permille(350));
        });
        cases.put("VENOM_KING_BANANA_CAT", () -> assertThat(atTick(24, solo(placed("venom001", "VENOM_KING_BANANA_CAT", 0, 0)))).contains(
                changed(24, Side.RIGHT, StatusType.POISON, 4, 4, "venom001"),
                new HeroHealed(new Tick(24), Side.LEFT, id("venom001"), 5, 0),
                changed(24, Side.LEFT, StatusType.REGEN, 1, 1, "venom001")));
        cases.put("ELECTRIC_FEATHER_DUSTER", () -> {
            List<BattleEvent> events = solo(placed("electro1", "ELECTRIC_FEATHER_DUSTER", 0, 0));
            assertThat(firstAttack("electro1", events).rawDamage()).isBetween(5, 6);
            assertThat(atTick(12, events)).contains(changed(12, Side.LEFT, StatusType.HASTE, 1, 1, "electro1"));
        });
        cases.put("THUMBS_UP_CAT", () -> {
            PlacedItem thumbs = placed("thumbs01", "THUMBS_UP_CAT", 0, 0);
            List<BattleEvent> healthy = solo(thumbs);
            List<BattleEvent> hurt = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(10, thumbs), empty(HUGE_HP));
            assertThat(changes(atTick(30, healthy), Side.LEFT, StatusType.BLOCK)).hasSize(1);
            assertThat(changes(atTick(30, hurt), Side.LEFT, StatusType.BLOCK)).extracting(StatusChanged::delta).containsExactly(5, 5);
        });
        cases.put("DEV_CAT", () -> {
            List<BattleEvent> events = solo(placed("devcat01", "DEV_CAT", 0, 1), placed("duster01", "FEATHER_DUSTER", 0, 2));
            assertThat(eventsOf(ItemTriggered.class, atTick(30, events))).extracting(triggered -> triggered.itemInstanceId().value())
                    .containsExactly("devcat01", "duster01");
        });
        cases.put("CRYING_CAT", () -> {
            List<BattleEvent> events = solo(placed("crying01", "CRYING_CAT", 0, 0));
            assertThat(firstAttack("crying01", events).rawDamage()).isBetween(3, 4);
            assertThat(atTick(24, events)).contains(changed(24, Side.RIGHT, StatusType.POISON, 1, 1, "crying01"),
                    changed(24, Side.RIGHT, StatusType.BLIND, 1, 1, "crying01"));
        });
        cases.put("SMUDGE_CAT", () -> {
            List<BattleEvent> events = solo(placed("smudge01", "SMUDGE_CAT", 0, 0), placed("huhcat01", "HUH_CAT", 2, 0),
                    placed("chili001", "BIRD_EYE_CHILI", 4, 0));
            assertThat(firstAttack("smudge01", events).rawDamage()).isBetween(5, 7);
            List<StatusChanged> thorns = changes(events, Side.LEFT, StatusType.THORNS);
            assertThat(thorns).isNotEmpty().allMatch(change -> change.delta() == 2 && change.sourceItemId().equals(Optional.of(id("smudge01"))));
            assertThat(thorns.getFirst().tick().value()).isGreaterThan(32);
        });
        cases.put("MAFIA_CAT", () -> {
            Loadout mafia = loadout(HUGE_HP, placed("mafia001", "MAFIA_CAT", 0, 0));
            List<BattleEvent> broke = simulate(LEFT_FIRST_SEED, mafia, empty(HUGE_HP));
            List<BattleEvent> rich = simulate(LEFT_FIRST_SEED, mafia.withGoldHeld(30), empty(HUGE_HP));
            assertThat(atTick(0, broke)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 14, 14, "mafia001"));
            assertThat(firstAttack("mafia001", rich).rawDamage() - firstAttack("mafia001", broke).rawDamage()).isEqualTo(6);
        });
        cases.put("MAXWELL_CAT", () -> {
            List<BattleEvent> events = solo(placed("maxwell1", "MAXWELL_CAT", 0, 0), placed("duster01", "FEATHER_DUSTER", 2, 0));
            assertThat(atTick(28, events)).contains(changed(28, Side.RIGHT, StatusType.BURN, 3, 3, "maxwell1"));
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(14));
        });
        cases.put("NYAN_CAT", () -> {
            List<BattleEvent> atFirst = atTick(22, solo(placed("nyancat1", "NYAN_CAT", 0, 0)));
            assertThat(atFirst).hasSize(5);
            assertThat(atFirst.get(1)).isInstanceOfSatisfying(AttackResolved.class, attack -> assertThat(attack.rawDamage()).isEqualTo(5));
            assertThat(atFirst.subList(2, 5)).containsExactly(changed(22, Side.LEFT, StatusType.HASTE, 2, 2, "nyancat1"),
                    changed(22, Side.LEFT, StatusType.LUCK, 2, 2, "nyancat1"), changed(22, Side.LEFT, StatusType.REGEN, 2, 2, "nyancat1"));
        });
        cases.put("KEYBOARD_CAT", () -> {
            List<BattleEvent> events = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(10, placed("keycat01", "KEYBOARD_CAT", 0, 0)), empty(HUGE_HP));
            assertThat(eventsOf(HeroRevived.class, events)).singleElement().satisfies(revived -> {
                assertThat(revived.side()).isEqualTo(Side.LEFT);
                assertThat(revived.sourceItemId()).isEqualTo(id("keycat01"));
                assertThat(revived.restoredHp().value()).isEqualTo(2);
            });
        });
        cases.put("GIGACHAD_CAT", () -> {
            List<BattleEvent> events = versus(List.of(placed("chad0001", "GIGACHAD_CAT", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.EMPOWER, 4, 4, "chad0001"),
                    changed(0, Side.LEFT, StatusType.BLOCK, 12, 12, "chad0001"));
            assertThat(firstAttack("chad0001", events).rawDamage()).isBetween(18, 22);
            assertThat(changes(events, Side.LEFT, StatusType.BLIND)).isEmpty();
            assertThat(changes(events, Side.LEFT, StatusType.COLD)).isNotEmpty();
        });
        cases.put("INSTANT_NOODLES", () -> assertThat(atTick(32,
                solo(placed("noodle01", "INSTANT_NOODLES", 0, 0), placed("banana01", "BANANA_CAT", 2, 0)))).contains(
                new HeroHealed(new Tick(32), Side.LEFT, id("noodle01"), 3, 0),
                changed(32, Side.RIGHT, StatusType.POISON, 1, 2, "noodle01")));
        cases.put("ICED_MILK_COFFEE", () -> assertThat(atTick(35, solo(placed("coffee01", "ICED_MILK_COFFEE", 0, 0)))).contains(
                changed(35, Side.LEFT, StatusType.HASTE, 2, 2, "coffee01")));
        cases.put("SIZZLING_BANH_MI", () -> assertThat(atTick(42, solo(placed("banhmi01", "SIZZLING_BANH_MI", 0, 0)))).contains(
                changed(42, Side.LEFT, StatusType.EMPOWER, 2, 2, "banhmi01"),
                changed(42, Side.LEFT, StatusType.BLOCK, 4, 4, "banhmi01"),
                new HeroHealed(new Tick(42), Side.LEFT, id("banhmi01"), 3, 0)));
        cases.put("BANANA_ICE_CREAM", () -> assertThat(atTick(32, solo(placed("icecrm01", "BANANA_ICE_CREAM", 0, 0)))).contains(
                changed(32, Side.RIGHT, StatusType.COLD, 3, 3, "icecrm01"),
                new HeroHealed(new Tick(32), Side.LEFT, id("icecrm01"), 2, 0)));
        cases.put("ENERGY_DRINK", () -> assertThat(atTick(38, solo(placed("energy01", "ENERGY_DRINK", 0, 0)))).contains(
                changed(38, Side.LEFT, StatusType.HASTE, 2, 2, "energy01"),
                changed(38, Side.LEFT, StatusType.EMPOWER, 1, 1, "energy01")));
        cases.put("PEARL_YOGURT", () -> {
            List<BattleEvent> events = versus(List.of(placed("yogurt01", "PEARL_YOGURT", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            int cleansed = triggerTicks("yogurt01", events).stream().filter(tick -> tick.value() > 32).findFirst().orElseThrow().value();
            assertThat(atTick(cleansed, events)).contains(
                    changed(cleansed, Side.LEFT, StatusType.BLIND, -2, 0, "yogurt01"),
                    changed(cleansed, Side.LEFT, StatusType.COLD, -2, 0, "yogurt01"));
            assertThat(changes(events, Side.LEFT, StatusType.REGEN).getFirst()).isEqualTo(changed(cleansed, Side.LEFT, StatusType.REGEN, 2, 2, "yogurt01"));
        });
        cases.put("BEEF_PHO", () -> assertThat(atTick(45, solo(placed("beefpho1", "BEEF_PHO", 0, 0)))).contains(
                new HeroHealed(new Tick(45), Side.LEFT, id("beefpho1"), 8, 0),
                changed(45, Side.LEFT, StatusType.EMPOWER, 2, 2, "beefpho1"),
                changed(45, Side.LEFT, StatusType.REGEN, 2, 2, "beefpho1"),
                changed(45, Side.LEFT, StatusType.LUCK, 2, 2, "beefpho1")));
        cases.put("COOL_SUNGLASSES", () -> {
            List<BattleEvent> events = versus(List.of(placed("shades01", "COOL_SUNGLASSES", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.LUCK, 3, 3, "shades01"));
            assertThat(changes(events, Side.LEFT, StatusType.BLIND).getFirst()).isEqualTo(changed(32, Side.LEFT, StatusType.BLIND, 1, 1, "huhcat01"));
        });
        cases.put("BODY_PILLOW", () -> {
            List<BattleEvent> events = solo(placed("pillow01", "BODY_PILLOW", 0, 0));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 8, 8, "pillow01"),
                    changed(0, Side.LEFT, StatusType.REGEN, 2, 2, "pillow01"));
            assertThat(atTick(40, events)).contains(changed(40, Side.LEFT, StatusType.BLOCK, 3, 11, "pillow01"));
        });
        cases.put("GRAB_JACKET", () -> {
            List<BattleEvent> events = solo(placed("jacket01", "GRAB_JACKET", 0, 0));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 14, 14, "jacket01"),
                    changed(0, Side.LEFT, StatusType.HASTE, 3, 3, "jacket01"));
            assertThat(atTick(35, events)).contains(changed(35, Side.LEFT, StatusType.HASTE, 1, 4, "jacket01"));
        });
        cases.put("HOLY_CONICAL_HAT", () -> {
            List<BattleEvent> events = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(20, placed("nonla001", "HOLY_CONICAL_HAT", 0, 0)),
                    loadout(HUGE_HP, placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 20, 20, "nonla001"),
                    new DivineShieldChanged(Tick.START, Side.LEFT, 1, 1));
            assertThat(atTick(41, events)).containsSubsequence(new FatigueTicked(new Tick(41), 5, 5),
                    changed(41, Side.LEFT, StatusType.BLIND, -2, 0, "nonla001"));
        });
        cases.put("MECHANICAL_KEYBOARD", () -> {
            List<BattleEvent> events = versus(List.of(placed("keybrd01", "MECHANICAL_KEYBOARD", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));
            AttackResolved fourthHit = attacks("duster01", events).get(3);
            AttackResolved counter = attacks("keybrd01", events).getFirst();
            assertThat(counter.tick()).isEqualTo(fourthHit.tick());
            assertThat(events.indexOf(counter)).isLessThan(events.indexOf(fourthHit));
            assertThat(counter.rawDamage()).isEqualTo(5);
            assertThat(counter.isMissed()).isFalse();
        });
        cases.put("RGB_GAMING_MOUSE", () -> assertThat(firstAttack("duster01",
                solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("mouse001", "RGB_GAMING_MOUSE", 1, 0))).tick()).isEqualTo(new Tick(15)));
        cases.put("KARAOKE_SPEAKER", () -> {
            List<BattleEvent> events = versus(List.of(placed("karaoke1", "KARAOKE_SPEAKER", 0, 0)), List.of(placed("helmet01", "MOTORBIKE_HELMET", 0, 0)));
            AttackResolved first = firstAttack("karaoke1", events);
            assertThat(first.tick()).isEqualTo(new Tick(35));
            assertThat(first.blockAbsorbed()).isZero();
            assertThat(first.hpLost()).isEqualTo(3);
            assertThat(atTick(35, events)).contains(changed(35, Side.RIGHT, StatusType.BLIND, 2, 2, "karaoke1"));
        });
        cases.put("SAPPHIRE_GEM", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("sapphir1", "SAPPHIRE_GEM", 1, 0),
                    placed("mask0001", "MEDICAL_MASK", 2, 0));
            assertThat(changes(events, Side.RIGHT, StatusType.COLD).getFirst()).isEqualTo(changed(16, Side.RIGHT, StatusType.COLD, 2, 2, "sapphir1"));
            assertThat(atTick(35, events)).contains(changed(35, Side.LEFT, StatusType.BLOCK, 4, 8, "sapphir1"));
        });
        cases.put("TOPAZ_GEM", () -> {
            PlacedItem duster = placed("duster01", "FEATHER_DUSTER", 0, 0);
            PlacedItem topaz = placed("topaz001", "TOPAZ_GEM", 1, 0);
            PlacedItem helmet = placed("helmet01", "MOTORBIKE_HELMET", 2, 0);
            assertThat(firstAttack("duster01", solo(duster, topaz, helmet)).tick()).isEqualTo(new Tick(14));
            assertThat(side(duster, topaz, helmet).defense().critReduction()).isEqualTo(new Permille(400));
        });
        return cases;
    }

    private static List<BattleEvent> solo(PlacedItem... items) {
        return simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, items), empty(HUGE_HP));
    }

    private static List<BattleEvent> versus(List<PlacedItem> left, List<PlacedItem> right) {
        return simulate(LEFT_FIRST_SEED, loadout(HUGE_HP, left.toArray(PlacedItem[]::new)), loadout(HUGE_HP, right.toArray(PlacedItem[]::new)));
    }

    private static SideRuntime side(PlacedItem... items) {
        return SideRuntime.of(Side.LEFT, loadout(HUGE_HP, items), FOOD_COMBO);
    }

    private static List<AttackResolved> attacks(String instanceId, List<BattleEvent> events) {
        return eventsOf(AttackResolved.class, events).stream().filter(attack -> attack.itemInstanceId().equals(id(instanceId))).toList();
    }

    private static AttackResolved firstAttack(String instanceId, List<BattleEvent> events) {
        return attacks(instanceId, events).getFirst();
    }

    private static List<Tick> triggerTicks(String instanceId, List<BattleEvent> events) {
        return eventsOf(ItemTriggered.class, events).stream()
                .filter(triggered -> triggered.itemInstanceId().equals(id(instanceId)) && triggered.tick().value() > 0)
                .map(ItemTriggered::tick)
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
