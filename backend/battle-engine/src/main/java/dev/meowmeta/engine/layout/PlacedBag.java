package dev.meowmeta.engine.layout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.Rotation;
public record PlacedBag(InstanceId id, Bag bag, Rotation rotation, Cell anchor) {
    public Placement placement() {
        return new Placement(bag.cells(), rotation, anchor);
    }
    public boolean holds(PlacedItem item) {
        return placement().cells().contains(item.anchor());
    }
}
