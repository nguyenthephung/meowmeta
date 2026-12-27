package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.StatusKind;
import dev.meowmeta.engine.catalog.StatusType;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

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

    List<StatusType> present(StatusKind kind) {
        return Arrays.stream(StatusType.values())
                .filter(status -> kindOf(status).filter(kind::equals).isPresent() && stacks(status) > 0)
                .toList();
    }

    int totalStacks(StatusKind kind) {
        return present(kind).stream().mapToInt(this::stacks).reduce(0, Math::addExact);
    }

    static Optional<StatusKind> kindOf(StatusType status) {
        return switch (status) {
            case BLOCK -> Optional.empty();
            case HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS -> Optional.of(StatusKind.BUFF);
            case POISON, BURN, BLIND, COLD -> Optional.of(StatusKind.DEBUFF);
        };
    }

    private static void requirePositive(int amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("stack additions must be positive: " + amount);
        }
    }
}
