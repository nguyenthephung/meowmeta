package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.layout.InstanceId;

/** One Storage Box entry; items and bags both count toward its limit (GDD 2.1). */
public sealed interface StoredEntry permits StoredItem, StoredBag {
    InstanceId id();

    ItemCode code();
}
