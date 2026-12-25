package dev.meowmeta.engine.craft;

import java.util.List;
import java.util.stream.Stream;

/** Items and bags kept outside the backpack (GDD 2.1); they never fight, earn gold, or craft. */
public record StorageBox(List<StoredEntry> entries) {
    public static final int CAPACITY = 12;

    public StorageBox {
        entries = List.copyOf(entries);
        if (entries.size() > CAPACITY) {
            throw new IllegalArgumentException("the Storage Box holds at most " + CAPACITY + " entries: " + entries.size());
        }
        if (entries.stream().map(StoredEntry::id).distinct().count() != entries.size()) {
            throw new IllegalArgumentException("duplicate instance id in the Storage Box");
        }
    }

    public static StorageBox empty() {
        return new StorageBox(List.of());
    }

    public boolean isFull() {
        return entries.size() == CAPACITY;
    }

    public StorageBox add(StoredEntry entry) {
        return new StorageBox(Stream.concat(entries.stream(), Stream.of(entry)).toList());
    }
}
