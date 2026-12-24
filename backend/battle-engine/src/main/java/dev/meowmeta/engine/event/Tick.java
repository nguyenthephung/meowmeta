package dev.meowmeta.engine.event;

import dev.meowmeta.engine.EngineLimits;

/** Battle tick index {@code 0..MAX_TICKS}; one tick is {@code TICK_MS}. */
public record Tick(int value) {
    public static final Tick START = new Tick(0);

    public Tick {
        if (value < 0 || value > EngineLimits.MAX_TICKS) {
            throw new IllegalArgumentException("Tick must be in 0.." + EngineLimits.MAX_TICKS + ": " + value);
        }
    }

    public Tick next() {
        return new Tick(value + 1);
    }

    public boolean isLast() {
        return value == EngineLimits.MAX_TICKS;
    }
}
