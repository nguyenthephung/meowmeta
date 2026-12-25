package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.layout.InstanceId;

public record StoredBag(InstanceId id, Bag bag) implements StoredEntry {
    @Override
    public ItemCode code() {
        return bag.code();
    }
}
