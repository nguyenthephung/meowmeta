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
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.ItemFrozen;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaChanged;
import dev.meowmeta.engine.event.StaminaFrozen;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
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
        cases.put("FROST_POP_CAT", () -> {
            List<BattleEvent> events = solo(placed("frost001", "FROST_POP_CAT", 0, 0));
            assertThat(firstAttack("frost001", events).rawDamage()).isBetween(5, 7);
            assertThat(atTick(19, events)).contains(changed(19, Side.RIGHT, StatusType.COLD, 4, 4, "frost001"),
                    new StaminaFrozen(new Tick(19), Side.RIGHT, 24));
        });
        cases.put("LEGENDARY_SANDAL", () -> {
            List<BattleEvent> events = versus(List.of(placed("legend01", "LEGENDARY_SANDAL", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(firstAttack("legend01", events).tick()).isEqualTo(new Tick(14));
            assertThat(firstAttack("legend01", events).rawDamage()).isBetween(6, 9);
            assertThat(changes(events, Side.LEFT, StatusType.BLIND)).isNotEmpty();
            assertThat(attacks("legend01", events)).noneMatch(AttackResolved::isMissed);
            assertThat(atTick(14, events)).contains(changed(14, Side.RIGHT, StatusType.BLIND, 2, 2, "legend01"));
        });
        cases.put("KEYBOARD_WARRIOR", () -> {
            List<BattleEvent> events = versus(List.of(placed("warrior1", "KEYBOARD_WARRIOR", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));
            assertThat(atTick(20, events)).contains(changed(20, Side.RIGHT, StatusType.POISON, 2, 2, "warrior1"),
                    changed(20, Side.RIGHT, StatusType.BLIND, 2, 2, "warrior1"));
            long dusterHits = attacks("duster01", events).stream().filter(hit -> !hit.isMissed()).count();
            assertThat(attacks("warrior1", events).stream().filter(attack -> attack.rawDamage() == 6)).hasSize((int) dusterHits);
            assertThat(attacks("warrior1", events)).filteredOn(attack -> attack.rawDamage() != 6).allMatch(attack -> attack.rawDamage() >= 7);
        });
        cases.put("FULLSTACK_DEV_CAT", () -> {
            List<BattleEvent> events = solo(placed("fullstk1", "FULLSTACK_DEV_CAT", 0, 0), placed("duster01", "FEATHER_DUSTER", 0, 1));
            assertThat(eventsOf(ItemTriggered.class, atTick(24, events))).extracting(triggered -> triggered.itemInstanceId().value())
                    .containsExactly("fullstk1", "duster01");
            assertThat(changes(atTick(24, events), Side.LEFT, StatusType.HASTE)).last()
                    .satisfies(haste -> assertThat(haste.sourceItemId()).contains(id("fullstk1")))
                    .satisfies(haste -> assertThat(haste.delta()).isEqualTo(2));
        });
        cases.put("INVINCIBLE_THUMBS_UP_CAT", () -> {
            PlacedItem thumbs = placed("invinc01", "INVINCIBLE_THUMBS_UP_CAT", 0, 0);
            List<BattleEvent> hurt = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(10, thumbs), empty(HUGE_HP));
            assertThat(changes(atTick(26, solo(thumbs)), Side.LEFT, StatusType.BLOCK)).extracting(StatusChanged::delta).containsExactly(9);
            assertThat(changes(atTick(26, hurt), Side.LEFT, StatusType.BLOCK)).extracting(StatusChanged::delta).containsExactly(9, 9);
            assertThat(changes(atTick(26, hurt), Side.LEFT, StatusType.REGEN)).extracting(StatusChanged::delta).containsExactly(3, 3);
        });
        cases.put("DJ_BONGO_CAT", () -> {
            List<BattleEvent> events = solo(placed("djbongo1", "DJ_BONGO_CAT", 0, 0), placed("elgato01", "EL_GATO", 0, 2));
            assertThat(firstAttack("djbongo1", events)).satisfies(attack -> {
                assertThat(attack.tick()).isEqualTo(new Tick(22));
                assertThat(attack.rawDamage()).isEqualTo(5);
            });
            assertThat(atTick(22, events)).contains(changed(22, Side.RIGHT, StatusType.BLIND, 2, 2, "djbongo1"));
            assertThat(changes(atTick(22, events), Side.LEFT, StatusType.EMPOWER)).extracting(StatusChanged::delta).containsExactly(2);
            assertThat(firstAttack("elgato01", events).tick()).isEqualTo(new Tick(18));
        });
        cases.put("GODFATHER_MAFIA_CAT", () -> {
            List<BattleEvent> events = versus(List.of(placed("boss0001", "GODFATHER_MAFIA_CAT", 0, 0)), List.of(placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 24, 24, "boss0001"),
                    changed(0, Side.LEFT, StatusType.LUCK, 5, 5, "boss0001"));
            assertThat(firstAttack("boss0001", events).tick()).isEqualTo(new Tick(28));
            assertThat(firstAttack("boss0001", events).rawDamage()).isBetween(12, 16);
            assertThat(changes(events, Side.LEFT, StatusType.BLIND)).isEmpty();
        });
        cases.put("COSMIC_MAXWELL_CAT", () -> {
            List<BattleEvent> events = solo(placed("cosmic01", "COSMIC_MAXWELL_CAT", 0, 0), placed("duster01", "FEATHER_DUSTER", 0, 2));
            assertThat(atTick(22, events)).contains(changed(22, Side.RIGHT, StatusType.BURN, 5, 5, "cosmic01"));
            assertThat(attacks("cosmic01", events)).singleElement().satisfies(blast -> {
                assertThat(blast.tick()).isEqualTo(new Tick(120));
                assertThat(blast.rawDamage()).isEqualTo(20);
            });
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(13));
        });
        cases.put("VAMPIRE_EL_GATO", () -> {
            List<BattleEvent> events = solo(placed("vampire1", "VAMPIRE_EL_GATO", 0, 0));
            assertThat(firstAttack("vampire1", events).rawDamage()).isBetween(10, 13);
            assertThat(atTick(19, events)).contains(changed(19, Side.RIGHT, StatusType.BURN, 2, 2, "vampire1"),
                    changed(19, Side.LEFT, StatusType.VAMPIRISM, 3, 3, "vampire1"));
        });
        cases.put("VENOM_PIG_SPEAR", () -> {
            List<BattleEvent> events = versus(List.of(placed("venomsp1", "VENOM_PIG_SPEAR", 0, 0)), List.of(placed("helmet01", "MOTORBIKE_HELMET", 0, 0)));
            AttackResolved first = firstAttack("venomsp1", events);
            assertThat(first.tick()).isEqualTo(new Tick(22));
            assertThat(first.blockAbsorbed()).isEqualTo(4);
            assertThat(first.hpLost()).isEqualTo(first.rawDamage() - 4);
            assertThat(atTick(22, events)).contains(changed(22, Side.RIGHT, StatusType.POISON, 4, 4, "venomsp1"));
        });
        cases.put("ROYAL_PEARL_COFFEE", () -> assertThat(atTick(30, solo(placed("royal001", "ROYAL_PEARL_COFFEE", 0, 0)))).contains(
                new HeroHealed(new Tick(30), Side.LEFT, id("royal001"), 4, 0),
                changed(30, Side.LEFT, StatusType.HASTE, 3, 3, "royal001"),
                changed(30, Side.LEFT, StatusType.REGEN, 1, 1, "royal001")));
        cases.put("SPICY_BANH_MI", () -> assertThat(atTick(35, solo(placed("spicy001", "SPICY_BANH_MI", 0, 0)))).contains(
                changed(35, Side.LEFT, StatusType.EMPOWER, 3, 3, "spicy001"),
                changed(35, Side.LEFT, StatusType.BLOCK, 6, 6, "spicy001"),
                changed(35, Side.RIGHT, StatusType.BURN, 3, 3, "spicy001")));
        cases.put("SPECIAL_NOODLE_PHO", () -> assertThat(atTick(38, solo(placed("special1", "SPECIAL_NOODLE_PHO", 0, 0)))).contains(
                new HeroHealed(new Tick(38), Side.LEFT, id("special1"), 14, 0),
                changed(38, Side.LEFT, StatusType.EMPOWER, 3, 3, "special1"),
                changed(38, Side.LEFT, StatusType.REGEN, 3, 3, "special1"),
                changed(38, Side.LEFT, StatusType.LUCK, 3, 3, "special1"),
                changed(38, Side.RIGHT, StatusType.POISON, 2, 2, "special1")));
        cases.put("FROST_POT_LID_SHIELD", () -> {
            List<BattleEvent> events = versus(List.of(placed("frostlid", "FROST_POT_LID_SHIELD", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0)));
            List<ItemTriggered> lids = eventsOf(ItemTriggered.class, events).stream().filter(triggered -> triggered.itemInstanceId().equals(id("frostlid"))).toList();
            assertThat(lids).isNotEmpty().allSatisfy(lid -> {
                assertThat(events.get(events.indexOf(lid) + 1)).isInstanceOfSatisfying(StatusChanged.class, cold -> {
                    assertThat(cold.statusType()).isEqualTo(StatusType.COLD);
                    assertThat(cold.delta()).isEqualTo(3);
                });
                assertThat(events.get(events.indexOf(lid) + 2)).isInstanceOfSatisfying(StaminaChanged.class,
                        drain -> assertThat(drain.side()).isEqualTo(Side.RIGHT));
            });
        });
        cases.put("TURBO_GRAB_JACKET", () -> {
            List<BattleEvent> events = solo(placed("turbo001", "TURBO_GRAB_JACKET", 0, 0));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 22, 22, "turbo001"),
                    changed(0, Side.LEFT, StatusType.HASTE, 6, 6, "turbo001"));
            assertThat(atTick(30, events)).contains(changed(30, Side.LEFT, StatusType.HASTE, 2, 8, "turbo001"));
        });
        cases.put("IMMORTAL_CONICAL_HAT", () -> {
            List<BattleEvent> events = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(20, placed("immort01", "IMMORTAL_CONICAL_HAT", 0, 0)),
                    loadout(HUGE_HP, placed("huhcat01", "HUH_CAT", 0, 0)));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 30, 30, "immort01"),
                    changed(0, Side.LEFT, StatusType.LUCK, 5, 5, "immort01"), new DivineShieldChanged(Tick.START, Side.LEFT, 2, 2));
            assertThat(atTick(41, events)).containsSubsequence(new FatigueTicked(new Tick(41), 5, 5),
                    new HeroHealed(new Tick(41), Side.LEFT, id("immort01"), 15, 15),
                    changed(41, Side.LEFT, StatusType.BLIND, -2, 0, "immort01"),
                    changed(41, Side.LEFT, StatusType.COLD, -2, 0, "immort01"));
        });
        cases.put("GODLY_GAMING_GEAR", () -> {
            List<BattleEvent> events = versus(List.of(placed("gear0001", "GODLY_GAMING_GEAR", 0, 0), placed("duster01", "FEATHER_DUSTER", 0, 1)),
                    List.of(placed("duster02", "FEATHER_DUSTER", 0, 0)));
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(14));
            assertThat(firstAttack("duster01", events).rawDamage()).isBetween(7, 8);
            long hitsTaken = attacks("duster02", events).stream().filter(hit -> !hit.isMissed()).count();
            assertThat(attacks("gear0001", events)).hasSize((int) (hitsTaken / 3)).allMatch(counter -> counter.rawDamage() == 8);
        });
        cases.put("MIND_HACK_HUH_CAT", () -> assertThat(atTick(26,
                versus(List.of(placed("hack0001", "MIND_HACK_HUH_CAT", 0, 0)), List.of(placed("clover01", "FOUR_LEAF_CLOVER", 0, 0))))).contains(
                changed(26, Side.RIGHT, StatusType.BLIND, 4, 4, "hack0001"),
                changed(26, Side.RIGHT, StatusType.COLD, 3, 3, "hack0001"),
                changed(26, Side.RIGHT, StatusType.LUCK, -2, 0, "hack0001"),
                changed(26, Side.LEFT, StatusType.BLOCK, 6, 6, "hack0001")));
        cases.put("GALAXY_NYAN_CAT", () -> {
            List<BattleEvent> atFirst = atTick(20, solo(placed("galaxy01", "GALAXY_NYAN_CAT", 0, 0)));
            assertThat(atFirst.get(1)).isInstanceOfSatisfying(AttackResolved.class, laser -> assertThat(laser.rawDamage()).isEqualTo(10));
            assertThat(atFirst.subList(2, 7)).containsExactly(changed(20, Side.LEFT, StatusType.HASTE, 3, 3, "galaxy01"),
                    changed(20, Side.LEFT, StatusType.LUCK, 3, 3, "galaxy01"), changed(20, Side.LEFT, StatusType.REGEN, 3, 3, "galaxy01"),
                    changed(20, Side.LEFT, StatusType.EMPOWER, 2, 2, "galaxy01"), new HeroHealed(new Tick(20), Side.LEFT, id("galaxy01"), 6, 0));
        });
        cases.put("SUPREME_GIGACHAD_CAT", () -> {
            PlacedItem supreme = placed("supreme1", "SUPREME_GIGACHAD_CAT", 0, 0);
            List<BattleEvent> events = solo(supreme);
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.EMPOWER, 6, 6, "supreme1"),
                    changed(0, Side.LEFT, StatusType.BLOCK, 20, 20, "supreme1"));
            assertThat(firstAttack("supreme1", events).rawDamage()).isBetween(28, 34);
            List<BattleEvent> doomed = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(10, supreme), empty(HUGE_HP));
            assertThat(eventsOf(HeroRevived.class, doomed)).containsExactly(new HeroRevived(new Tick(31), Side.LEFT, id("supreme1"), new Hp(3)));
        });
        cases.put("DRIFT_KING", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("drift001", "DRIFT_KING", 1, 0));
            assertThat(atTick(30, events)).contains(changed(30, Side.LEFT, StatusType.HASTE, 2, 3, "drift001"));
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(14));
            assertThat(attacks("drift001", events)).hasSameSizeAs(triggerTicks("duster01", events)).allMatch(zap -> zap.rawDamage() == 3);
            assertThat(attacks("drift001", events).getFirst().tick()).isEqualTo(new Tick(14));
        });
        cases.put("PYRO_CAT", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("shades01", "COOL_SUNGLASSES", 1, 0),
                    placed("pyrocat1", "PYRO_CAT", 0, 3));
            List<AttackResolved> crits = attacks("duster01", events).stream().filter(AttackResolved::isCrit).toList();
            assertThat(crits).isNotEmpty().allSatisfy(crit -> {
                assertThat(events.get(events.indexOf(crit) + 1)).isInstanceOfSatisfying(ItemTriggered.class,
                        pyro -> assertThat(pyro.itemInstanceId()).isEqualTo(id("pyrocat1")));
                assertThat(events.get(events.indexOf(crit) + 2)).isInstanceOfSatisfying(StatusChanged.class, burn -> {
                    assertThat(burn.statusType()).isEqualTo(StatusType.BURN);
                    assertThat(burn.delta()).isEqualTo(2);
                });
            });
            assertThat(changes(events, Side.RIGHT, StatusType.BURN)).allMatch(burn -> burn.delta() == 2 || burn.delta() == -1);
        });
        cases.put("NITRO_CHAOS", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("nitro001", "NITRO_CHAOS", 1, 0));
            List<BattleEvent> plain = solo(placed("duster01", "FEATHER_DUSTER", 0, 0));
            assertThat(eventsOf(ItemTriggered.class, events).stream().filter(triggered -> triggered.itemInstanceId().equals(id("duster01"))).findFirst()
                    .orElseThrow().milliStaminaAfter().value()).isEqualTo(5_000 - 525);
            assertThat(triggerTicks("duster01", events).stream().filter(tick -> tick.value() > 40 && tick.value() <= 70).count())
                    .isGreaterThan(triggerTicks("duster01", plain).stream().filter(tick -> tick.value() > 40 && tick.value() <= 70).count());
        });
        cases.put("SHARK_TYCOON", () -> {
            Loadout shark = loadout(HUGE_HP, placed("shark001", "SHARK_TYCOON", 0, 0));
            assertThat(atTick(0, simulate(LEFT_FIRST_SEED, shark.withGoldHeld(31), empty(HUGE_HP)))).contains(
                    changed(0, Side.LEFT, StatusType.BLOCK, 45, 45, "shark001"));
            List<BattleEvent> broke = simulate(LEFT_FIRST_SEED, shark, empty(HUGE_HP));
            assertThat(changes(broke, Side.LEFT, StatusType.BLOCK)).isEmpty();
            assertThat(atTick(40, broke)).contains(changed(40, Side.LEFT, StatusType.LUCK, 2, 2, "shark001"));
        });
        cases.put("GODFATHER", () -> {
            List<BattleEvent> events = solo(placed("spiked01", "SPIKED_HELMET", 0, 0), placed("godfath1", "GODFATHER", 2, 0));
            assertThat(changes(atTick(0, events), Side.LEFT, StatusType.THORNS)).extracting(StatusChanged::delta).containsExactly(1, 1, 4);
            assertThat(attacks("godfath1", atTick(0, events))).hasSize(2).allMatch(shot -> shot.rawDamage() == 3);
        });
        cases.put("GEM_MOGUL", () -> {
            List<BattleEvent> events = versus(List.of(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("ruby0001", "RUBY_GEM", 1, 0),
                    placed("mogul001", "GEM_MOGUL", 2, 0)), List.of(placed("helmet01", "MOTORBIKE_HELMET", 0, 0)));
            assertThat(atTick(0, events)).containsSubsequence(changed(0, Side.RIGHT, StatusType.BLOCK, 12, 12, "helmet01"),
                    changed(0, Side.RIGHT, StatusType.BLOCK, -3, 9, "mogul001"), changed(0, Side.LEFT, StatusType.BLOCK, 3, 3, "mogul001"));
            assertThat(changes(events, Side.RIGHT, StatusType.BURN).getFirst().delta()).isEqualTo(2);
        });
        cases.put("ABYSSAL_CRY", () -> {
            List<BattleEvent> events = solo(placed("venomsp1", "VENOM_PIG_SPEAR", 0, 0), placed("abyssal1", "ABYSSAL_CRY", 1, 0));
            assertThat(eventsOf(StatusTicked.class, events).stream().filter(ticked -> ticked.statusType() == PeriodicStatus.POISON)
                    .map(ticked -> ticked.tick().value())).startsWith(34, 51, 68);
            assertThat(changes(events, Side.RIGHT, StatusType.BLIND)).containsExactly(changed(88, Side.RIGHT, StatusType.BLIND, 3, 3, "abyssal1"));
        });
        cases.put("NIGHT_OWL", () -> {
            List<BattleEvent> events = solo(placed("duster01", "FEATHER_DUSTER", 0, 0), placed("nightowl", "NIGHT_OWL", 1, 0));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.VAMPIRISM, 4, 4, "nightowl"));
            assertThat(firstAttack("duster01", events).rawDamage() - firstAttack("duster01", solo(placed("duster01", "FEATHER_DUSTER", 0, 0))).rawDamage())
                    .isEqualTo(1);
        });
        cases.put("FATIGUE_MONARCH", () -> {
            List<BattleEvent> events = simulate(fatigueFrom(1), LEFT_FIRST_SEED, loadout(HUGE_HP, placed("monarch1", "FATIGUE_MONARCH", 0, 0)), empty(HUGE_HP));
            assertThat(atTick(1, events)).containsSubsequence(changed(1, Side.LEFT, StatusType.REGEN, 6, 6, "monarch1"),
                    changed(1, Side.LEFT, StatusType.BLOCK, 18, 18, "monarch1"), new FatigueTicked(new Tick(1), 0, 1));
            assertThat(eventsOf(FatigueTicked.class, events).get(3)).isEqualTo(new FatigueTicked(new Tick(31), 2, 4));
        });
        cases.put("OVERCLOCKER", () -> {
            List<BattleEvent> events = solo(placed("popcat01", "POP_CAT", 0, 0), placed("duster01", "FEATHER_DUSTER", 2, 0),
                    placed("overclk1", "OVERCLOCKER", 4, 0));
            assertThat(firstAttack("popcat01", events).tick()).isEqualTo(new Tick(17));
            assertThat(firstAttack("duster01", events).tick()).isEqualTo(new Tick(16));
            int activations = triggerTicks("popcat01", events).size() + triggerTicks("duster01", events).size();
            assertThat(attacks("overclk1", events)).hasSize(activations / 10).allMatch(laser -> laser.rawDamage() == 12);
        });
        cases.put("ZERO_DAY_CAT", () -> {
            List<BattleEvent> events = versus(List.of(placed("zeroday1", "ZERO_DAY_CAT", 0, 0)), List.of(placed("duster01", "FEATHER_DUSTER", 0, 0),
                    placed("elgato01", "EL_GATO", 1, 0), placed("clover01", "FOUR_LEAF_CLOVER", 2, 0)));
            assertThat(eventsOf(ItemFrozen.class, events)).containsExactly(new ItemFrozen(Tick.START, Side.RIGHT, id("elgato01"), 20));
            List<StatusChanged> steal = eventsOf(StatusChanged.class, atTick(45, events)).stream()
                    .filter(change -> change.sourceItemId().equals(Optional.of(id("zeroday1")))).toList();
            assertThat(steal).hasSize(2);
            assertThat(steal.getFirst()).satisfies(taken -> {
                assertThat(taken.side()).isEqualTo(Side.RIGHT);
                assertThat(taken.delta()).isEqualTo(-1);
            });
            assertThat(steal.getLast()).satisfies(gained -> {
                assertThat(gained.side()).isEqualTo(Side.LEFT);
                assertThat(gained.statusType()).isEqualTo(steal.getFirst().statusType());
                assertThat(gained.delta()).isEqualTo(1);
            });
        });
        cases.put("MECHA_FORGER", () -> {
            List<BattleEvent> events = solo(placed("electro1", "ELECTRIC_FEATHER_DUSTER", 0, 0), placed("spiked01", "SPIKED_HELMET", 1, 0),
                    placed("helmet01", "MOTORBIKE_HELMET", 3, 0), placed("forger01", "MECHA_FORGER", 5, 0));
            assertThat(atTick(0, events)).contains(changed(0, Side.LEFT, StatusType.BLOCK, 37, 37, "spiked01"),
                    changed(0, Side.LEFT, StatusType.BLOCK, 12, 49, "helmet01"), changed(0, Side.LEFT, StatusType.BLOCK, 20, 69, "forger01"));
            assertThat(firstAttack("electro1", events).rawDamage()).isBetween(6, 8);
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
        return SideRuntime.of(Side.LEFT, loadout(HUGE_HP, items), BattleFixtures.RULES);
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
