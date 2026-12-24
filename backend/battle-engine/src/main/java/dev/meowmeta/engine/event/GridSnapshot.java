package dev.meowmeta.engine.event;

import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;

/** Bags and items of one backpack, each list in anchor {@code (y, x)} order. */
public record GridSnapshot(List<PlacedBag> bags, List<PlacedItem> items) {
    public GridSnapshot {
        bags = List.copyOf(bags);
        items = List.copyOf(items);
    }
}
