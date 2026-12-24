package dev.meowmeta.engine.summary;

import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.layout.InstanceId;

public record ItemCombatStats(InstanceId itemInstanceId, ItemCode itemCode, int triggers, int damageDealt, int blockGained, int hpHealed) {
    public ItemCombatStats {
        if (triggers < 0 || damageDealt < 0 || blockGained < 0 || hpHealed < 0) {
            throw new IllegalArgumentException("item combat stats must be non-negative");
        }
    }
}
