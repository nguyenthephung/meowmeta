package dev.meowmeta.engine.battle;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.catalog.Rules;
import java.util.Set;
import java.util.stream.Collectors;
/** What a battle reads from the catalog besides both loadouts: {@code rules.json} and the recipe results {@code OWN_CRAFTED_ITEMS} targets. */
public record BattleRules(Rules rules, Set<ItemCode> craftedItems) {
    public BattleRules {
        craftedItems = Set.copyOf(craftedItems);
    }
    public static BattleRules of(Catalog catalog) {
        return new BattleRules(catalog.rules(), catalog.recipes().stream().map(Recipe::result).collect(Collectors.toUnmodifiableSet()));
    }
}
