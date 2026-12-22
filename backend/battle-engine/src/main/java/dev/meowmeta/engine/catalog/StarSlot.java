package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.grid.Cell;
import java.util.List;

/** A star cell relative to the item's normalized origin; matches a neighbour carrying any tag in {@code accepts} (A1). */
public record StarSlot(Cell offset, List<Tag> accepts) {
    public StarSlot {
        accepts = List.copyOf(accepts);
    }
}
