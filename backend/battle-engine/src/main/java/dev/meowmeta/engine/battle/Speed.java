package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Permille;

final class Speed {
    static final Permille NEUTRAL = new Permille(1_000);

    private Speed() {
    }

    /** GDD 6.1 steps 1-2: {@code TICK_MS * speedMultiplier / 1000}. */
    static int perTick(Permille speed) {
        return EngineLimits.TICK_MS * speed.value() / 1_000;
    }
}
