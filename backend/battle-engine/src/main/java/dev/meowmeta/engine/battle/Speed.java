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
    private static final long MAX_HERO_SPEED = 1_750;
    private static final long MAX_COMBINED_SPEED = 2_000;
    private static final MilliStamina BASE_STAMINA_PER_TICK = new MilliStamina(EngineLimits.TICK_MS);

    private Speed() {
    }

    static Permille of(StatusBook statuses) {
        long net = NEUTRAL.value()
                + PERMILLE_PER_STACK * statuses.stacks(StatusType.HASTE)
                - PERMILLE_PER_STACK * statuses.stacks(StatusType.COLD);
        return new Permille((int) Math.clamp(net, MIN_SPEED, MAX_HERO_SPEED));
    }

    static MilliStamina staminaPerTick() {
        return BASE_STAMINA_PER_TICK;
    }

    static Millis cooldownPerTick(Permille itemSpeed, Permille heroSpeed) {
        long combined = Math.clamp((long) itemSpeed.value() * heroSpeed.value() / PERMILLE_SCALE, MIN_SPEED, MAX_COMBINED_SPEED);
        return new Millis(Math.toIntExact(EngineLimits.TICK_MS * combined / PERMILLE_SCALE));
    }
}
