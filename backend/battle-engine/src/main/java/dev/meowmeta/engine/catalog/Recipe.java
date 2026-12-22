package dev.meowmeta.engine.catalog;

public record Recipe(RecipeCode code, ItemCode primary, ItemCode secondary, ItemCode result) {
    public Recipe {
        if (primary.equals(secondary)) {
            throw new IllegalArgumentException("recipe primary and secondary must differ: " + primary);
        }
    }
}
