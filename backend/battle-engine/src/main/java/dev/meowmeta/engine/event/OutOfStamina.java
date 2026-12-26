package dev.meowmeta.engine.event;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.layout.InstanceId;
public record OutOfStamina(Tick tick, Side side, InstanceId itemInstanceId, MilliStamina milliStamina) implements BattleEvent {
}
