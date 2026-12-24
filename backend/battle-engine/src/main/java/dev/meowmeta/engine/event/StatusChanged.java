package dev.meowmeta.engine.event;

import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Optional;

public record StatusChanged(Tick tick, Side side, StatusType statusType, int delta, int newTotal, Optional<InstanceId> sourceItemId)
        implements BattleEvent {
    public StatusChanged {
        if (delta == 0) {
            throw new IllegalArgumentException("StatusChanged delta must not be 0");
        }
        if (newTotal < 0) {
            throw new IllegalArgumentException("StatusChanged newTotal must be non-negative: " + newTotal);
        }
    }
}
