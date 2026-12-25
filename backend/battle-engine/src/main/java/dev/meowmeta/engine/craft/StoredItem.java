package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.layout.InstanceId;

public record StoredItem(InstanceId id, Item item) implements StoredEntry {
    @Override
    public ItemCode code() {
        return item.code();
    }
}
