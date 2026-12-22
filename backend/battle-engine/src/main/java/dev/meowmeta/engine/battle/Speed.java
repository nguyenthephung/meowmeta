package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;

final class Speed {
    static final Permille NEUTRAL = new Permille(1_000);
    private static final long PERMILLE_SCALE = 1_000;
    private static final long PERMILLE_PER_STACK = 20;
    private static final long MIN_SPEED = 250;
    private static final long MAX_SPEED = 3_000;

    private Speed() {
    }

    static Permille of(StatusBook statuses) {
        long net = NEUTRAL.value()
                + PERMILLE_PER_STACK * statuses.stacks(StatusType.HASTE)
                - PERMILLE_PER_STACK * statuses.stacks(StatusType.COLD);
        return new Permille((int) Math.clamp(net, MIN_SPEED, MAX_SPEED));
    }

    static MilliStamina staminaPerTick(Permille speed) {
        return new MilliStamina(scaledTick(speed));
    }

    /** GDD 6.1 step 2: {@code floor(itemSpeed x heroSpeed / 1000)} scales one tick, each division rounding down. */
    static Millis cooldownPerTick(Permille itemSpeed, Permille heroSpeed) {
        long combined = (long) itemSpeed.value() * heroSpeed.value() / PERMILLE_SCALE;
        return new Millis(Math.toIntExact(EngineLimits.TICK_MS * combined / PERMILLE_SCALE));
    }

    private static int scaledTick(Permille speed) {
        return (int) (EngineLimits.TICK_MS * (long) speed.value() / PERMILLE_SCALE);
    }
}
