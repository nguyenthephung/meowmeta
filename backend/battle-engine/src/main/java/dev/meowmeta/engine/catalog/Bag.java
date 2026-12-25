package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.grid.Polyomino;
import java.util.List;

/** A bag that opens backpack cells; enforces the parser invariants listed in {@code catalog/schema/bag.schema.json}. */
public record Bag(
        ItemCode code,
        LocalizedName name,
        Rarity rarity,
        ClassPool classPool,
        int price,
        boolean shopEligible,
        boolean sellable,
        boolean movable,
        Polyomino cells,
        List<Effect> effects) {
    public Bag {
        effects = List.copyOf(effects);
        if (!sellable && shopEligible) {
            throw new IllegalArgumentException("a starter bag (sellable false) must have shopEligible false");
        }
        if (effects.stream().anyMatch(effect -> effect.reaches(ModifierTarget.THIS_ITEM))) {
            throw new IllegalArgumentException("THIS_ITEM targets the owning item, so a bag effect cannot use it");
        }
        if (effects.stream().anyMatch(Effect::firesOnCooldown)) {
            throw new IllegalArgumentException("bags declare no cooldownMs, so they cannot use the ON_COOLDOWN trigger");
        }
        if (effects.stream().anyMatch(Effect::countsStarTargets)) {
            throw new IllegalArgumentException("STAR_TARGET_COUNT_AT_LEAST counts the owning item's star links, so a bag effect cannot use it");
        }
    }
}
