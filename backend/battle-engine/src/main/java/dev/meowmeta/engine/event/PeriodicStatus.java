package dev.meowmeta.engine.event;

import dev.meowmeta.engine.catalog.StatusType;

/** Statuses that tick on a period (GDD 6.1 step 4); declaration order is the D1 tick order. */
public enum PeriodicStatus {
    BURN, POISON, REGEN;

    public StatusType statusType() {
        return switch (this) {
            case BURN -> StatusType.BURN;
            case POISON -> StatusType.POISON;
            case REGEN -> StatusType.REGEN;
        };
    }
}
