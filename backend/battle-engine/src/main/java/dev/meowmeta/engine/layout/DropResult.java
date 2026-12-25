package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.grid.PlacementViolation;

/** STATECHART 2 drop of a held item: placed on free cells, swapped with the one item it covers, or snapped back. */
public sealed interface DropResult {
    record Placed(Layout layout) implements DropResult {
    }

    record Swapped(Layout layout, PlacedItem displaced) implements DropResult {
    }

    /** {@link PlacementViolation#OVERLAP} here means the item covers two or more items. */
    record Rejected(PlacementViolation violation) implements DropResult {
    }
}
