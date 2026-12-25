package dev.meowmeta.engine.shop;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.layout.StarMatrix;
import dev.meowmeta.engine.layout.StarSolver;
import java.util.List;
import java.util.stream.Stream;
/**
 * GDD 2.5 and 6.3: the gold that {@code SHOP_START} and {@code SHOP_END} effects of the grid's bags and items earn. A
 * {@link Loadout} holds only the grid, so the Storage Box never earns gold. Conditions read the same star links and bag
 * contents as the battle does.
 */
public final class ShopGoldEffects {
    private record ShopSource(List<Effect> effects, int starLinks, int ownedItems) {
    }
    private ShopGoldEffects() {
    }
    /** Runs each time a round's shop opens, after the round gold (GDD 2.5). */
    public static int shopStart(Loadout loadout) {
        return earned(loadout, Trigger.ShopStart.class);
    }
    /** Runs at FIGHT, before the ghost snapshot (GDD 2.5). */
    public static int shopEnd(Loadout loadout) {
        return earned(loadout, Trigger.ShopEnd.class);
    }
    private static int earned(Loadout loadout, Class<? extends Trigger> trigger) {
        StarMatrix stars = StarSolver.solve(loadout.layout());
        List<PlacedItem> items = loadout.items();
        Stream<ShopSource> bags = loadout.bags().stream()
                .map(bag -> new ShopSource(bag.bag().effects(), 0, Math.toIntExact(items.stream().filter(bag::holds).count())));
        Stream<ShopSource> gridItems = items.stream()
                .map(item -> new ShopSource(item.item().effects(), stars.linksFrom(item.id()).size(), 1));
        return Stream.concat(bags, gridItems)
                .flatMap(source -> source.effects().stream()
                        .filter(effect -> trigger.isInstance(effect.trigger()))
                        .filter(effect -> effect.conditions().stream().allMatch(condition -> holds(condition, source))))
                .map(ShopGoldEffects::gold)
                .reduce(0, Math::addExact);
    }
    private static boolean holds(Condition condition, ShopSource source) {
        return switch (condition) {
            case Condition.StarTargetCountAtLeast atLeast -> source.starLinks() >= atLeast.count();
            case Condition.BagItemCountAtLeast atLeast -> source.ownedItems() >= atLeast.count();
            case Condition.Chance chance -> throw battleOnly(chance);
            case Condition.EveryNthTrigger nth -> throw battleOnly(nth);
            case Condition.HpBelow below -> throw battleOnly(below);
            case Condition.EnemyHasStatus status -> throw battleOnly(status);
            case Condition.EnemyDebuffCountAtLeast debuffs -> throw battleOnly(debuffs);
        };
    }
    private static int gold(Effect effect) {
        if (effect.starTag().isPresent()) {
            throw new UnsupportedOperationException("a shop effect with starTag is outside the MVP effect set: " + effect);
        }
        return effect.actions().stream()
                .map(action -> action instanceof Action.Gold gold ? gold.amount() : outsideShop(action))
                .reduce(0, Math::addExact);
    }
    private static int outsideShop(Action action) {
        throw new UnsupportedOperationException("GDD 2.5 shop triggers only run GOLD, not " + action);
    }
    private static UnsupportedOperationException battleOnly(Condition condition) {
        return new UnsupportedOperationException(condition + " has no meaning in the Shop Phase (GDD 2.5)");
    }
}
