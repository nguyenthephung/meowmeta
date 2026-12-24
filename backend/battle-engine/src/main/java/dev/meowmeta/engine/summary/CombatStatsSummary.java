package dev.meowmeta.engine.summary;

import java.util.List;

/** Per-item totals of each side's grid items in anchor {@code (y, x)} order; Storage Box items are not listed. */
public record CombatStatsSummary(List<ItemCombatStats> left, List<ItemCombatStats> right) {
    public CombatStatsSummary {
        left = List.copyOf(left);
        right = List.copyOf(right);
    }
}
