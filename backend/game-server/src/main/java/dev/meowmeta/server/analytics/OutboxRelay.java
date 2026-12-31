package dev.meowmeta.server.analytics;

import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Polls {@code PENDING} rows from {@code analytics_outbox} with {@code FOR UPDATE SKIP LOCKED} and publishes them
 * at-least-once to Kafka keyed by {@code battleId} (GDD 7.3, STATECHART 6).
 */
@Component
public class OutboxRelay {
    private static final Logger LOG = LoggerFactory.getLogger(OutboxRelay.class);
    private static final int MAX_ERROR_LENGTH = 1000;

    private final AnalyticsOutbox outbox;
    private final TransactionTemplate transactions;
    private final KafkaTemplate<String, String> kafka;
    private final int batchSize;
    private final long sendTimeoutMs;

    OutboxRelay(
            AnalyticsOutbox outbox,
            TransactionTemplate transactions,
            KafkaTemplate<String, String> kafka,
            @Value("${meowmeta.analytics.relay-batch-size:50}") int batchSize,
            @Value("${meowmeta.analytics.send-timeout-ms:3000}") long sendTimeoutMs) {
        this.outbox = outbox;
        this.transactions = transactions;
        this.kafka = kafka;
        if (batchSize <= 0) {
            throw new IllegalArgumentException("relay-batch-size must be positive: " + batchSize);
        }
        if (sendTimeoutMs <= 0) {
            throw new IllegalArgumentException("send-timeout-ms must be positive: " + sendTimeoutMs);
        }
        this.batchSize = batchSize;
        this.sendTimeoutMs = sendTimeoutMs;
    }

    @Scheduled(fixedDelayString = "${meowmeta.analytics.relay-delay-ms:500}")
    void poll() {
        relayPending();
    }

    /** Claims up to one batch of {@code PENDING} rows and relays them to Kafka; returns the count acknowledged. */
    public int relayPending() {
        Integer published = transactions.execute(status -> {
            List<AnalyticsOutbox.PendingEntry> entries = outbox.claimPending(batchSize);
            int count = 0;
            for (AnalyticsOutbox.PendingEntry entry : entries) {
                try {
                    kafka.send(entry.topic(), entry.battleId().toString(), entry.payload())
                            .get(sendTimeoutMs, TimeUnit.MILLISECONDS);
                    outbox.markPublished(entry.outboxId());
                    count++;
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    outbox.recordFailure(entry.outboxId(), formatError(e));
                    break;
                } catch (Exception e) {
                    LOG.warn("Failed to publish analytics outbox {} for battle {}", entry.outboxId(), entry.battleId(), e);
                    outbox.recordFailure(entry.outboxId(), formatError(e));
                    break;
                }
            }
            return count;
        });
        return published == null ? 0 : published;
    }

    private static String formatError(Throwable error) {
        Throwable root = error instanceof ExecutionException && error.getCause() != null ? error.getCause() : error;
        String detail = root.getMessage();
        String formatted = detail == null || detail.isBlank()
                ? root.getClass().getSimpleName()
                : root.getClass().getSimpleName() + ": " + detail;
        return formatted.length() <= MAX_ERROR_LENGTH ? formatted : formatted.substring(0, MAX_ERROR_LENGTH);
    }
}
