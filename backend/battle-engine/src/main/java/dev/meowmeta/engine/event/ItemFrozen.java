package dev.meowmeta.engine.event;
import dev.meowmeta.engine.layout.InstanceId;
/** {@code untilTick}: the item gains no cooldown progress on ticks {@code t < untilTick}. */
public record ItemFrozen(Tick tick, Side side, InstanceId itemInstanceId, int untilTick) implements BattleEvent {
    public ItemFrozen {
        if (untilTick <= tick.value()) {
            throw new IllegalArgumentException("ItemFrozen untilTick " + untilTick + " must be after tick " + tick.value());
        }
    }
}
