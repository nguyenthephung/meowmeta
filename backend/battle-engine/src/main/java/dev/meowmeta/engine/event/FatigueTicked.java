package dev.meowmeta.engine.event;

import dev.meowmeta.engine.EngineLimits;

public record FatigueTicked(Tick tick, int leftDamage, int rightDamage) implements BattleEvent {
    public FatigueTicked {
        if (tick.value() < EngineLimits.FATIGUE_START_TICK) {
            throw new IllegalArgumentException("Fatigue starts at tick " + EngineLimits.FATIGUE_START_TICK + ": " + tick);
        }
        if (leftDamage < 0 || rightDamage < 0) {
            throw new IllegalArgumentException("Fatigue damage must be non-negative");
        }
    }
}
