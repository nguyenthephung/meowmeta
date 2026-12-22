package dev.meowmeta.engine.event;

import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.layout.InstanceId;

public record StaminaChanged(Tick tick, Side side, int delta, MilliStamina newTotal, InstanceId sourceItemId) implements BattleEvent {
    public StaminaChanged {
        if (delta == 0) {
            throw new IllegalArgumentException("StaminaChanged delta must not be 0");
        }
    }
}
