package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Polyomino;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/** A non-bag catalog item; enforces the parser invariants listed in {@code catalog/schema/item.schema.json}. */
public record Item(
        ItemCode code,
        LocalizedName name,
        List<Tag> tags,
        Rarity rarity,
        ClassPool classPool,
        int price,
        boolean shopEligible,
        boolean onSaleEligible,
        Permille sellRefund,
        Polyomino cells,
        List<StarSlot> starSlots,
        Optional<Millis> cooldown,
        MilliStamina staminaCost,
        Optional<Permille> critBonus,
        List<Effect> effects) {
    public Item {
        tags = List.copyOf(tags);
        starSlots = List.copyOf(starSlots);
        effects = List.copyOf(effects);
        if (tags.isEmpty() || tags.contains(Tag.BAG)) {
            throw new IllegalArgumentException("item tags must be non-empty and exclude BAG: " + tags);
        }
        for (StarSlot star : starSlots) {
            if (cells.contains(star.offset())) {
                throw new IllegalArgumentException("star slot " + star.offset() + " overlaps the item's own cells");
            }
        }
        boolean firesOnOwnCooldown = effects.stream().anyMatch(Effect::firesOnOwnCooldown);
        if (cooldown.isPresent() != firesOnOwnCooldown) {
            throw new IllegalArgumentException(cooldown.isPresent()
                    ? "cooldownMs is declared but no effect without starTag uses the ON_COOLDOWN trigger"
                    : "an ON_COOLDOWN effect without starTag needs the item to declare cooldownMs");
        }
        if (effects.stream().anyMatch(effect -> effect.reaches(ModifierTarget.BAG_CONTENTS))) {
            throw new IllegalArgumentException("BAG_CONTENTS targets the contents of the owning bag, so only a bag effect can use it");
        }
        if (effects.stream().anyMatch(Effect::countsBagItems)) {
            throw new IllegalArgumentException("BAG_ITEM_COUNT_AT_LEAST counts the owning bag's items, so only a bag effect can use it");
        }
        if (tags.contains(Tag.GEM) && !coversOrthogonalNeighbours(cells, starSlots)) {
            throw new IllegalArgumentException("A2: a GEM must declare a star slot on every orthogonal neighbour of its cells");
        }
    }

    private static boolean coversOrthogonalNeighbours(Polyomino cells, List<StarSlot> starSlots) {
        Set<Cell> starOffsets = starSlots.stream().map(StarSlot::offset).collect(Collectors.toSet());
        return cells.cells().stream()
                .flatMap(cell -> cell.orthogonalNeighbours().stream())
                .filter(neighbour -> !cells.contains(neighbour))
                .allMatch(starOffsets::contains);
    }
}
