package dev.meowmeta.engine.catalog;

/** A3 from {@code catalog/rules.json}: speed bonus a FOOD item gains per distinct other FOOD itemCode orthogonally adjacent. */
public record FoodComboRule(Permille speedBonus) {
}
