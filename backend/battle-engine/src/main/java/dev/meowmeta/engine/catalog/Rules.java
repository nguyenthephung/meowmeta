package dev.meowmeta.engine.catalog;

/** {@code catalog/rules.json}; {@code subclassPickRound} is the GDD 1.2 Round that opens the Subclass pick. */
public record Rules(
        FoodComboRule foodCombo,
        HeroHpCurve heroHp,
        FatigueRule fatigue,
        int subclassPickRound,
        EconomyRule economy,
        ShopRule shop) {
}
