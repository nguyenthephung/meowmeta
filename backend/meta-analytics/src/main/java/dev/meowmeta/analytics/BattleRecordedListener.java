package dev.meowmeta.analytics;

import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

/**
 * Consumes {@code meowmeta.battle-recorded.v1}, validates at the boundary, updates winrate counters,
 * and routes invalid payloads to the dead-letter topic without stalling the consumer (GDD 7.3).
 */
@Component
public final class BattleRecordedListener {
    private static final Logger LOG = LoggerFactory.getLogger(BattleRecordedListener.class);

    private final BattleRecordedParser parser;
    private final WinrateCounters counters;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final String dltTopic;
    private final long dltSendTimeoutMs;

    public BattleRecordedListener(
            BattleRecordedParser parser,
            WinrateCounters counters,
            KafkaTemplate<String, String> kafkaTemplate,
            @Value("${meowmeta.analytics.dlt-topic:meowmeta.battle-recorded.v1.dlt}") String dltTopic,
            @Value("${meowmeta.analytics.dlt-send-timeout-ms:3000}") long dltSendTimeoutMs) {
        this.parser = parser;
        this.counters = counters;
        this.kafkaTemplate = kafkaTemplate;
        this.dltTopic = dltTopic;
        if (dltSendTimeoutMs <= 0) {
            throw new IllegalArgumentException("dlt-send-timeout-ms must be positive: " + dltSendTimeoutMs);
        }
        this.dltSendTimeoutMs = dltSendTimeoutMs;
    }

    @KafkaListener(topics = "${meowmeta.analytics.topic:meowmeta.battle-recorded.v1}")
    public void onMessage(ConsumerRecord<String, String> record) {
        switch (parser.parse(record.value())) {
            case BattleRecordedParser.ParseResult.Valid(BattleRecordedEvent event) -> counters.record(event);
            case BattleRecordedParser.ParseResult.Invalid(String reason) -> rejectToDlt(record, reason);
        }
    }

    private void rejectToDlt(ConsumerRecord<String, String> record, String reason) {
        LOG.warn(
                "Rejecting invalid BattleRecorded record on {}[{}] offset {} key={}: {}",
                record.topic(),
                record.partition(),
                record.offset(),
                record.key(),
                reason);
        try {
            kafkaTemplate.send(dltTopic, record.key(), record.value())
                    .get(dltSendTimeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            LOG.error("Interrupted while routing rejected record key={} to {}", record.key(), dltTopic, e);
        } catch (Exception e) {
            LOG.error("Failed to route rejected record key={} to {}", record.key(), dltTopic, e);
        } finally {
            counters.recordRejected();
        }
    }
}
