package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.catalog.RecipeCode;

/** Mirrors {@code RecipeLink} in {@code docs/API_CONTRACT.yaml}. */
public record RecipeLine(RecipeCode recipe, IngredientPair pair, LineColor color, boolean locked) {
    public RecipeLine {
        if (locked && color == LineColor.GOLD) {
            throw new IllegalArgumentException("a locked line is never GOLD: " + pair);
        }
    }
}
