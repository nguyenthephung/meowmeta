package dev.meowmeta.analytics;

import dev.meowmeta.engine.catalog.ItemCode;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Maintains deduplicated Prometheus winrate counters for {@code BattleRecorded} v1 events (GDD 7.3, Q2–Q4).
 */
@Component
public final class WinrateCounters {
    public static final String BATTLES_METRIC = "meowmeta.battles";
    public static final String CRAFTED_ITEM_BATTLES_METRIC = "meowmeta.crafted.item.battles";
    public static final String REJECTED_METRIC = "meowmeta.analytics.rejected";

    private final MeterRegistry meterRegistry;
    private final Counter rejectedCounter;
    private final Set<BattleRecordedEvent.BattleId> seenBattleIds = ConcurrentHashMap.newKeySet();

    public WinrateCounters(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
        this.rejectedCounter = Counter.builder(REJECTED_METRIC)
                .description("Invalid BattleRecorded Kafka records routed to the dead-letter topic")
                .register(meterRegistry);
    }

    /** Records a valid battle event once per unique {@code battleId}; returns {@code false} if already counted. */
    public boolean record(BattleRecordedEvent event) {
        if (!seenBattleIds.add(event.battleId())) {
            return false;
        }
        String outcome = event.outcome().name();
        String opponentKind = event.opponentKind().name();

        Counter.builder(BATTLES_METRIC)
                .description("Player battles counted by class, subclass, outcome, and opponent kind")
                .tag("class_code", event.classCode().name())
                .tag("subclass_code", event.subclassCode().labelValue())
                .tag("outcome", outcome)
                .tag("opponent_kind", opponentKind)
                .register(meterRegistry)
                .increment();

        for (ItemCode itemCode : event.craftedItemCodes()) {
            Counter.builder(CRAFTED_ITEM_BATTLES_METRIC)
                    .description("Player battles counted per distinct crafted item present at FIGHT time")
                    .tag("item_code", itemCode.value())
                    .tag("outcome", outcome)
                    .tag("opponent_kind", opponentKind)
                    .register(meterRegistry)
                    .increment();
        }
        return true;
    }

    public void recordRejected() {
        rejectedCounter.increment();
    }
}
