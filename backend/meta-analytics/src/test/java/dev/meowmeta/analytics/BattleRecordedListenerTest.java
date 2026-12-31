package dev.meowmeta.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import dev.meowmeta.engine.catalog.CatalogLoader;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.Test;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;

class BattleRecordedListenerTest {
    private static final String TOPIC = "meowmeta.battle-recorded.v1";
    private static final String DLT_TOPIC = "meowmeta.battle-recorded.v1.dlt";
    private static final BattleRecordedParser PARSER = new BattleRecordedParser(
            CatalogLoader.load(MetaAnalyticsApplication.resolveCatalogDir("../../catalog")));

    @Test
    void dltSendFailurePropagatesWithoutIncrementingRejectedCounter() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        WinrateCounters counters = new WinrateCounters(registry);
        @SuppressWarnings("unchecked")
        KafkaTemplate<String, String> kafkaTemplate = mock(KafkaTemplate.class);
        when(kafkaTemplate.send(DLT_TOPIC, "bad-key", "{bad"))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("broker down")));

        BattleRecordedListener listener = new BattleRecordedListener(PARSER, counters, kafkaTemplate, DLT_TOPIC, 1000);
        ConsumerRecord<String, String> record = new ConsumerRecord<>(TOPIC, 0, 1L, "bad-key", "{bad");

        assertThatThrownBy(() -> listener.onMessage(record))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Failed publishing rejected event to DLT");
        assertThat(registry.counter(WinrateCounters.REJECTED_METRIC).count()).isZero();
    }

    @Test
    void dltSendInterruptionRestoresInterruptFlagAndPropagatesWithoutIncrementingRejectedCounter() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        WinrateCounters counters = new WinrateCounters(registry);
        @SuppressWarnings("unchecked")
        KafkaTemplate<String, String> kafkaTemplate = mock(KafkaTemplate.class);
        CompletableFuture<SendResult<String, String>> interruptedFuture = new CompletableFuture<>() {
            @Override
            public SendResult<String, String> get(long timeout, TimeUnit unit) throws InterruptedException {
                throw new InterruptedException("shutdown");
            }
        };
        when(kafkaTemplate.send(DLT_TOPIC, "bad-key", "{bad")).thenReturn(interruptedFuture);

        BattleRecordedListener listener = new BattleRecordedListener(PARSER, counters, kafkaTemplate, DLT_TOPIC, 1000);
        ConsumerRecord<String, String> record = new ConsumerRecord<>(TOPIC, 0, 2L, "bad-key", "{bad");

        try {
            assertThatThrownBy(() -> listener.onMessage(record))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("Interrupted publishing rejected event to DLT");
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
            assertThat(registry.counter(WinrateCounters.REJECTED_METRIC).count()).isZero();
        } finally {
            Thread.interrupted();
        }
    }

    @Test
    void dltSendSuccessIncrementsRejectedCounter() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        WinrateCounters counters = new WinrateCounters(registry);
        @SuppressWarnings("unchecked")
        KafkaTemplate<String, String> kafkaTemplate = mock(KafkaTemplate.class);
        when(kafkaTemplate.send(DLT_TOPIC, "bad-key", "{bad"))
                .thenReturn(CompletableFuture.completedFuture(null));

        BattleRecordedListener listener = new BattleRecordedListener(PARSER, counters, kafkaTemplate, DLT_TOPIC, 1000);
        ConsumerRecord<String, String> record = new ConsumerRecord<>(TOPIC, 0, 3L, "bad-key", "{bad");

        listener.onMessage(record);

        assertThat(registry.counter(WinrateCounters.REJECTED_METRIC).count()).isEqualTo(1.0);
    }
}
