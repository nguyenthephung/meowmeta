package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.StatusType;
import java.util.EnumMap;
import java.util.Map;

final class StatusBook {
    private final Map<StatusType, Integer> stacks = new EnumMap<>(StatusType.class);

    int stacks(StatusType status) {
        return stacks.getOrDefault(status, 0);
    }

    int add(StatusType status, int amount) {
        requirePositive(amount);
        int total = Math.addExact(stacks(status), amount);
        stacks.put(status, total);
        return total;
    }

    int remove(StatusType status, int amount) {
        if (amount < 0) {
            throw new IllegalArgumentException("stack removals must be non-negative: " + amount);
        }
        int removed = Math.min(stacks(status), amount);
        stacks.put(status, stacks(status) - removed);
        return removed;
    }

    private static void requirePositive(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("stack additions must be positive: " + amount);
        }
    }
}
