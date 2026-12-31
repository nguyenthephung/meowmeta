package dev.meowmeta.engine.balance;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.CatalogLoader;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

class LateGameStressPacingTest {
    private static final Path CATALOG_DIR = Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("catalog");
    private static final int ROUND_FIFTEEN = 15;
    private static final int SEEDS_PER_PAIR = 200;
    private static final int MIN_MEAN_TICKS = 160;
    private static final int MAX_MEAN_TICKS = 320;
    private static final int MIN_BATTLE_TICKS = 100;

    @Test
    @Timeout(value = 180, unit = TimeUnit.SECONDS)
    void phase65_fullCraftedRoundFifteenBuildsAverageSixteenToThirtyTwoSecondsWithNoSubTenSecondBlowouts() {
        Catalog catalog = CatalogLoader.load(CATALOG_DIR);
        BattleRules rules = BattleRules.of(catalog);
        Map<String, Item> items = catalog.items().stream().collect(Collectors.toMap(i -> i.code().value(), Function.identity()));
        Map<String, Bag> bags = catalog.bags().stream().collect(Collectors.toMap(b -> b.code().value(), Function.identity()));
        Hp maxHp = catalog.rules().heroHp().maxHp(ROUND_FIFTEEN);
        assertThat(maxHp).isEqualTo(new Hp(438));

        List<Loadout> builds = List.of(
                chaosPlayerBuild(bags, items, maxHp),
                richPlayerBuild(bags, items, maxHp),
                emoPlayerBuild(bags, items, maxHp),
                techPlayerBuild(bags, items, maxHp));

        long totalTicks = 0;
        int battles = 0;
        int shortest = Integer.MAX_VALUE;
        for (int leftIndex = 0; leftIndex < builds.size(); leftIndex++) {
            for (int rightIndex = 0; rightIndex < builds.size(); rightIndex++) {
                if (leftIndex == rightIndex) {
                    continue;
                }
                int pairIndex = 9_000 + leftIndex * builds.size() + rightIndex;
                for (int seedIndex = 0; seedIndex < SEEDS_PER_PAIR; seedIndex++) {
                    long seed = BalanceSimulation.subSeed(ROUND_FIFTEEN, pairIndex, seedIndex);
                    List<BattleEvent> events = BattleSimulator.simulate(rules, seed, builds.get(leftIndex), builds.get(rightIndex));
                    int ticks = ((BattleEnded) events.getLast()).tick().value();
                    totalTicks += ticks;
                    shortest = Math.min(shortest, ticks);
                    battles++;
                }
            }
        }
        int meanTicks = Math.toIntExact(totalTicks / battles);
        assertThat(meanTicks).as("Round 15 full-crafted stress mean ticks").isBetween(MIN_MEAN_TICKS, MAX_MEAN_TICKS);
        assertThat(shortest).as("Shortest Round 15 stress battle ticks").isGreaterThanOrEqualTo(MIN_BATTLE_TICKS);
    }

    private static List<PlacedBag> fullBags(Map<String, Bag> bags, String classBag) {
        return List.of(
                bag(bags, "b1", "STARTER_BACKPACK", 2, 2),
                bag(bags, "b2", classBag, 6, 2),
                bag(bags, "b3", "LEATHER_POUCH", 2, 0),
                bag(bags, "b4", "LEATHER_POUCH", 4, 0),
                bag(bags, "b5", "LEATHER_POUCH", 6, 0),
                bag(bags, "b6", "BELT_POUCH", 8, 2),
                bag(bags, "b7", "LEATHER_POUCH", 0, 2));
    }

    private static Loadout chaosPlayerBuild(Map<String, Bag> bags, Map<String, Item> items, Hp maxHp) {
        return Loadout.of(ClassCode.CHAOS, maxHp, fullBags(bags, "CHAOS_POTTY_BAG"), List.of(
                item(items, "c1", "NITRO_EXHAUST_BAZOOKA_L", 2, 2),
                item(items, "c2", "POP_CAT_FLAMETHROWER", 3, 2),
                item(items, "c3", "VAMPIRE_EL_GATO", 4, 2),
                item(items, "c4", "SACRED_FLAME_SANDAL", 6, 2),
                item(items, "c5", "SPICY_BANH_MI", 0, 2),
                item(items, "c6", "TURBO_GRAB_JACKET", 2, 0),
                item(items, "c7", "SPIKED_HELMET", 4, 0),
                item(items, "c8", "FROST_POT_LID_SHIELD", 6, 0),
                item(items, "c9", "BUBBLE_MILK_TEA", 8, 2),
                item(items, "c10", "PYRO_CAT", 5, 2)));
    }

    private static Loadout richPlayerBuild(Map<String, Bag> bags, Map<String, Item> items, Hp maxHp) {
        return Loadout.of(ClassCode.RICH, maxHp, fullBags(bags, "RICH_CASH_SUITCASE"), List.of(
                item(items, "r1", "GODFATHER_MAFIA_CAT", 2, 0),
                item(items, "r2", "TYCOON_BELUGA", 6, 2),
                item(items, "r3", "STREET_BARRICADE_Z", 2, 2),
                item(items, "r4", "SPIKED_HELMET", 4, 0),
                item(items, "r5", "IMMORTAL_CONICAL_HAT", 6, 0),
                item(items, "r6", "DRAGON_BOOMERANG_SANDAL", 0, 2),
                item(items, "r7", "SMUDGE_CAT", 5, 2),
                item(items, "r8", "BUBBLE_MILK_TEA", 8, 2),
                item(items, "r9", "SHARK_TYCOON", 6, 3))).withGoldHeld(30);
    }

    private static Loadout emoPlayerBuild(Map<String, Bag> bags, Map<String, Item> items, Hp maxHp) {
        return Loadout.of(ClassCode.EMO, maxHp, fullBags(bags, "EMO_TEAR_POUCH"), List.of(
                item(items, "e1", "VENOM_KING_BANANA_CAT", 2, 0),
                item(items, "e2", "KEYBOARD_WARRIOR", 6, 2),
                item(items, "e3", "CAT_TREE_TOWER", 2, 2),
                item(items, "e4", "VAMPIRE_EL_GATO", 0, 2),
                item(items, "e5", "IMMORTAL_CONICAL_HAT", 4, 0),
                item(items, "e6", "SPIKED_HELMET", 6, 0),
                item(items, "e7", "SPECIAL_NOODLE_PHO", 4, 3),
                item(items, "e8", "BUBBLE_MILK_TEA", 8, 2),
                item(items, "e9", "ABYSSAL_CRY", 5, 2)));
    }

    private static Loadout techPlayerBuild(Map<String, Bag> bags, Map<String, Item> items, Hp maxHp) {
        return Loadout.of(ClassCode.TECH, maxHp, fullBags(bags, "TECH_CHARGER_BACKPACK"), List.of(
                item(items, "t1", "GALAXY_NYAN_CAT", 2, 0),
                item(items, "t2", "ELECTRIC_FEATHER_DUSTER", 6, 2),
                item(items, "t3", "FULLSTACK_DEV_CAT", 2, 2),
                item(items, "t4", "ROYAL_PEARL_COFFEE", 4, 2),
                item(items, "t5", "MIND_HACK_HUH_CAT", 7, 2),
                item(items, "t6", "FROST_POT_LID_SHIELD", 4, 0),
                item(items, "t7", "SPIKED_HELMET", 6, 0),
                item(items, "t8", "GODLY_GAMING_GEAR", 2, 3),
                item(items, "t9", "BUBBLE_MILK_TEA", 8, 2),
                item(items, "t10", "OVERCLOCKER", 5, 2)));
    }

    private static PlacedBag bag(Map<String, Bag> bags, String id, String code, int x, int y) {
        return new PlacedBag(new InstanceId("stress" + id), bags.get(code), Rotation.R0, new Cell(x, y));
    }

    private static PlacedItem item(Map<String, Item> items, String id, String code, int x, int y) {
        return new PlacedItem(new InstanceId("stress" + id), items.get(code), Rotation.R0, new Cell(x, y));
    }
}
