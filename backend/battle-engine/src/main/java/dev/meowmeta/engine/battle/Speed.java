package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;

final class Speed {
    static final Permille NEUTRAL = new Permille(1_000);

    private Speed() {
    }

    static MilliStamina staminaPerTick(Permille speed) {
        return new MilliStamina(scaledTick(speed));
    }

    static Millis cooldownPerTick(Permille speed) {
        return new Millis(scaledTick(speed));
    }

    private static int scaledTick(Permille speed) {
        return EngineLimits.TICK_MS * speed.value() / 1_000;
    }
}
