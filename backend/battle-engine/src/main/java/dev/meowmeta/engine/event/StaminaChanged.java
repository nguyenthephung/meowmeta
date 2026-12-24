package dev.meowmeta.engine.event;

import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.layout.InstanceId;

public record StaminaChanged(Tick tick, Side side, MilliStaminaDelta delta, MilliStamina newTotal, InstanceId sourceItemId) implements BattleEvent {
}
