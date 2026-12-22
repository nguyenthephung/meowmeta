package dev.meowmeta.engine.event;

import dev.meowmeta.engine.layout.InstanceId;

public record OutOfStamina(Tick tick, Side side, InstanceId itemInstanceId) implements BattleEvent {
}
