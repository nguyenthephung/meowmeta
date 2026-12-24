package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/** D2 single-pass greedy crafter over orthogonally adjacent ingredient pairs in the backpack. */
public final class RecipeCrafter {
    private record Candidate(int recipeIndex, Recipe recipe, PlacedItem primary, PlacedItem secondary) {
        IngredientPair pair() {
            return new IngredientPair(primary.id(), secondary.id());
        }
    }

    private static final Comparator<Candidate> D2_ORDER = Comparator
            .comparing(Candidate::primary, Layout.BY_ANCHOR)
            .thenComparingInt(Candidate::recipeIndex)
            .thenComparing(Candidate::secondary, Layout.BY_ANCHOR);

    private final List<Recipe> recipes;
    private final Map<ItemCode, Item> itemsByCode;

    public RecipeCrafter(Catalog catalog) {
        this.recipes = catalog.recipes();
        this.itemsByCode = catalog.items().stream().collect(Collectors.toMap(Item::code, Function.identity()));
    }

    /** Mints an id from {@code newInstanceId} only for each GOLD line, in line order. */
    public CraftOutcome craft(Layout layout, StorageBox storage, Set<IngredientPair> locks, Supplier<InstanceId> newInstanceId) {
        List<RecipeLine> lines = new ArrayList<>();
        Set<InstanceId> consumed = new HashSet<>();
        Layout grid = layout;
        StorageBox box = storage;
        for (Candidate candidate : candidates(layout)) {
            IngredientPair pair = candidate.pair();
            boolean locked = locks.contains(pair);
            if (locked || consumed.contains(pair.primary()) || consumed.contains(pair.secondary())) {
                lines.add(new RecipeLine(candidate.recipe().code(), pair, LineColor.BLUE, locked));
                continue;
            }
            Layout withoutIngredients = grid.remove(candidate.primary()).remove(candidate.secondary());
            Item result = itemsByCode.get(candidate.recipe().result());
            PlacedItem primary = candidate.primary();
            boolean fitsInGrid = withoutIngredients.fits(new Placement(result.cells(), primary.rotation(), primary.anchor()));
            if (!fitsInGrid && box.isFull()) {
                lines.add(new RecipeLine(candidate.recipe().code(), pair, LineColor.BLUE, false));
                continue;
            }
            InstanceId crafted = newInstanceId.get();
            grid = withoutIngredients;
            if (fitsInGrid) {
                grid = grid.place(new PlacedItem(crafted, result, primary.rotation(), primary.anchor()));
            } else {
                box = box.add(new StoredItem(crafted, result));
            }
            consumed.add(pair.primary());
            consumed.add(pair.secondary());
            lines.add(new RecipeLine(candidate.recipe().code(), pair, LineColor.GOLD, false));
        }
        return new CraftOutcome(lines, grid, box);
    }

    private List<Candidate> candidates(Layout layout) {
        List<Candidate> candidates = new ArrayList<>();
        for (PlacedItem primary : layout.items()) {
            for (int index = 0; index < recipes.size(); index++) {
                Recipe recipe = recipes.get(index);
                if (!recipe.primary().equals(primary.code())) {
                    continue;
                }
                for (PlacedItem secondary : layout.neighbours(primary)) {
                    if (recipe.secondary().equals(secondary.code())) {
                        candidates.add(new Candidate(index, recipe, primary, secondary));
                    }
                }
            }
        }
        candidates.sort(D2_ORDER);
        return candidates;
    }
}
