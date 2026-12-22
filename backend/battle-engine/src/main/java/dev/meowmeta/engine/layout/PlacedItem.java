package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.Rotation;

public record PlacedItem(InstanceId id, Item item, Rotation rotation, Cell anchor) {
    public ItemCode code() {
        return item.code();
    }

    public Placement placement() {
        return new Placement(item.cells(), rotation, anchor);
    }
}
