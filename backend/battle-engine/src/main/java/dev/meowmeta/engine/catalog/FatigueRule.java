package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.event.Tick;

/** GDD 6.1 step 5 from {@code catalog/rules.json}: from {@code startTick}, every 10 ticks, both heroes take {@code (t - startTick) / 10 + 1}. */
public record FatigueRule(Tick startTick) {
    private static final int INTERVAL_TICKS = 10;

    public FatigueRule {
        if (startTick.value() < 1) {
            throw new IllegalArgumentException("fatigue.startTick must be at least 1: " + startTick);
        }
    }

    public boolean firesAt(Tick tick) {
        int sinceStart = tick.value() - startTick.value();
        return sinceStart >= 0 && sinceStart % INTERVAL_TICKS == 0;
    }

    public int damageAt(Tick tick) {
        if (!firesAt(tick)) {
            throw new IllegalArgumentException("Fatigue does not fire at " + tick + " when it starts at " + startTick);
        }
        return (tick.value() - startTick.value()) / INTERVAL_TICKS + 1;
    }
}
