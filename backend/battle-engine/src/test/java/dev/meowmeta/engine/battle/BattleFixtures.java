package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.FatigueRule;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.List;

final class BattleFixtures {
    static final long LEFT_FIRST_SEED = 2L;
    static final long RIGHT_FIRST_SEED = 1L;
    static final int HUGE_HP = 9_999;

    private BattleFixtures() {
    }

    static Bag bag(String code) {
        return LayoutFixtures.CATALOG.bags().stream().filter(bag -> bag.code().value().equals(code)).findFirst().orElseThrow();
    }

    static List<PlacedBag> openBags() {
        return List.of(
                starterBackpack("bag00001", 0, 0),
                starterBackpack("bag00002", 4, 0),
                starterBackpack("bag00003", 0, 3),
                starterBackpack("bag00004", 4, 3));
    }

    static PlacedBag starterBackpack(String id, int x, int y) {
        return bagAt(id, "STARTER_BACKPACK", x, y);
    }

    static PlacedBag bagAt(String id, String code, int x, int y) {
        return new PlacedBag(new InstanceId(id), bag(code), Rotation.R0, new Cell(x, y));
    }

    static Loadout loadout(int maxHp, PlacedItem... items) {
        return Loadout.of(ClassCode.CHAOS, new Hp(maxHp), openBags(), List.of(items));
    }

    static Loadout loadout(List<PlacedBag> bags, PlacedItem... items) {
        return Loadout.of(ClassCode.TECH, new Hp(HUGE_HP), bags, List.of(items));
    }

    static Loadout empty(int maxHp) {
        return Loadout.of(ClassCode.EMO, new Hp(maxHp), List.of(), List.of());
    }

    static final BattleRules RULES = BattleRules.of(LayoutFixtures.CATALOG);

    static List<BattleEvent> simulate(long seed, Loadout left, Loadout right) {
        return BattleSimulator.simulate(RULES, seed, left, right);
    }

    static List<BattleEvent> simulate(BattleRules rules, long seed, Loadout left, Loadout right) {
        return BattleSimulator.simulate(rules, seed, left, right);
    }
    static BattleRules fatigueFrom(int startTick) {
        Rules catalog = LayoutFixtures.CATALOG.rules();
        return new BattleRules(new Rules(catalog.foodCombo(), catalog.heroHp(), new FatigueRule(new Tick(startTick)), catalog.subclassPickRound(),
                catalog.economy(), catalog.shop()),
                RULES.craftedItems());
    }
    static SeededRng afterCoinToss(long seed) {
        SeededRng rng = new SeededRng(seed);
        rng.next();
        return rng;
    }

    static <T extends BattleEvent> List<T> eventsOf(Class<T> type, List<BattleEvent> events) {
        return events.stream().filter(type::isInstance).map(type::cast).toList();
    }

    static List<BattleEvent> atTick(int tick, List<BattleEvent> events) {
        return events.stream().filter(event -> event.tick().equals(new Tick(tick))).toList();
    }
}
