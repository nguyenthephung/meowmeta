package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.layout.Layout;
import java.util.List;

/** Every recipe line in D2 order, plus the backpack and Storage Box after the GOLD lines crafted. */
public record CraftOutcome(List<RecipeLine> lines, Layout layout, StorageBox storage) {
    public CraftOutcome {
        lines = List.copyOf(lines);
    }
}
