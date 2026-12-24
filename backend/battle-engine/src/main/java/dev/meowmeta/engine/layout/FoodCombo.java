package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.catalog.FoodComboRule;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Tag;

/** A3 global adjacency rule; it does not use star slots. */
public record FoodCombo(FoodComboRule rule) {
    public Permille speedBonus(Layout layout, PlacedItem item) {
        if (!isFood(item)) {
            return new Permille(0);
        }
        long distinctOtherFoods = layout.neighbours(item).stream()
                .filter(FoodCombo::isFood)
                .map(PlacedItem::code)
                .filter(code -> !code.equals(item.code()))
                .distinct()
                .count();
        return new Permille(Math.toIntExact(distinctOtherFoods * rule.speedBonus().value()));
    }

    private static boolean isFood(PlacedItem item) {
        return item.item().tags().contains(Tag.FOOD);
    }
}
