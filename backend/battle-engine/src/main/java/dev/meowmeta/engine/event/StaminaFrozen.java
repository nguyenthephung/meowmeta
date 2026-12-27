package dev.meowmeta.engine.event;
/** {@code untilTick}: the hero regenerates no stamina on ticks {@code t < untilTick}. */
public record StaminaFrozen(Tick tick, Side side, int untilTick) implements BattleEvent {
    public StaminaFrozen {
        if (untilTick <= tick.value()) {
            throw new IllegalArgumentException("StaminaFrozen untilTick " + untilTick + " must be after tick " + tick.value());
        }
    }
}
