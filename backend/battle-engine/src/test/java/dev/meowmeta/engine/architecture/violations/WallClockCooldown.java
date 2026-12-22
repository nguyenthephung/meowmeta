package dev.meowmeta.engine.architecture.violations;

import java.time.Instant;

public final class WallClockCooldown {

    public long elapsedMillis(long startedAt) {
        return System.currentTimeMillis() - startedAt;
    }

    public Instant stamp() {
        return Instant.now();
    }
}
