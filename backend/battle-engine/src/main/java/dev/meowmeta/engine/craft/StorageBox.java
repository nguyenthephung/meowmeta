package dev.meowmeta.engine.craft;

import java.util.List;
import java.util.stream.Stream;

/** Items kept outside the backpack (GDD 2.1); they never fight, earn gold, or craft. */
public record StorageBox(List<StoredItem> items) {
    public static final int CAPACITY = 12;

    public StorageBox {
        items = List.copyOf(items);
        if (items.size() > CAPACITY) {
            throw new IllegalArgumentException("the Storage Box holds at most " + CAPACITY + " items: " + items.size());
        }
        if (items.stream().map(StoredItem::id).distinct().count() != items.size()) {
            throw new IllegalArgumentException("duplicate instance id in the Storage Box");
        }
    }

    public static StorageBox empty() {
        return new StorageBox(List.of());
    }

    public boolean isFull() {
        return items.size() == CAPACITY;
    }

    public StorageBox add(StoredItem item) {
        return new StorageBox(Stream.concat(items.stream(), Stream.of(item)).toList());
    }
}
