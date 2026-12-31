package dev.meowmeta.server.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import java.util.regex.Pattern;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.testcontainers.kafka.KafkaContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class OutboxRelayIntegrationTest extends GameServerIntegrationTest {
    private static final String TOPIC = BattleRecorded.TOPIC;
    private static final Pattern CANONICAL_UUID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");
    private static final Pattern UTC_RFC_3339 = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,9})?Z$");
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Path FIXTURES_DIR = Path.of("../../docs/events/fixtures/valid");

    @Autowired
    private KafkaContainer kafka;

    @Test
    void fightPublishesSingleBattleRecordedEventMatchingFixtureAndMarksOutboxPublished() throws Exception {
        jdbc.sql("DELETE FROM ghosts WHERE round = 1").update();
        String runId = createRun("CHAOS");

        HttpResponse<String> response = post("/api/runs/" + runId + "/battles", newKey(), "");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        JsonNode replay = json(response);
        String battleId = replay.get("battleId").asString();

        awaitTrue(Duration.ofSeconds(10), () -> "PUBLISHED".equals(outboxRow(battleId).get("status")));

        Map<String, Object> row = outboxRow(battleId);
        assertThat(row.get("status")).isEqualTo("PUBLISHED");
        assertThat((Integer) row.get("attempts")).isGreaterThanOrEqualTo(1);
        assertThat(row.get("last_error")).isNull();
        assertThat(row.get("published_at")).isNotNull();

        List<ConsumerRecord<String, String>> records = consumeForBattle(battleId, Duration.ofSeconds(10));
        assertThat(records).hasSize(1);
        ConsumerRecord<String, String> record = records.getFirst();
        assertThat(record.key()).matches(CANONICAL_UUID).isEqualTo(battleId);

        JsonNode payload = JSON.readTree(record.value());
        String recordedAt = payload.get("recordedAt").asString();
        assertThat(recordedAt).matches(UTC_RFC_3339);
        assertThat(Instant.parse(recordedAt)).isNotNull();

        ObjectNode expected = (ObjectNode) JSON.readTree(Files.readString(FIXTURES_DIR.resolve("round1-chaos-bot-win.json")));
        expected.put("battleId", battleId);
        expected.put("runId", runId);
        expected.put("outcome", replay.get("outcome").asString());
        expected.put("recordedAt", recordedAt);
        assertThat(payload).isEqualTo(expected);
    }

    @Test
    void idempotentFightReplayProducesExactlyOneOutboxRowAndKafkaRecord() {
        String runId = createRun("TECH");
        String key = newKey();

        HttpResponse<String> first = post("/api/runs/" + runId + "/battles", key, "");
        HttpResponse<String> second = post("/api/runs/" + runId + "/battles", key, "");

        assertThat(first.statusCode()).isEqualTo(201);
        assertThat(second.statusCode()).isEqualTo(201);
        assertThat(second.body()).isEqualTo(first.body());

        String battleId = json(first).get("battleId").asString();
        awaitTrue(Duration.ofSeconds(10), () -> "PUBLISHED".equals(outboxRow(battleId).get("status")));

        long outboxCount = jdbc.sql("SELECT count(*) FROM analytics_outbox WHERE battle_id = ?::uuid")
                .param(battleId)
                .query(Long.class)
                .single();
        assertThat(outboxCount).isEqualTo(1);
        assertThat(consumeForBattle(battleId, Duration.ofSeconds(10))).hasSize(1);
    }

    @Test
    void kafkaOutageKeepsFight201AndOutboxPendingThenPublishesAfterRecovery() {
        awaitTrue(Duration.ofSeconds(10), () -> pendingOutboxCount() == 0);
        String runId = createRun("EMO");
        String battleId;
        String outcome;

        kafka.getDockerClient().pauseContainerCmd(kafka.getContainerId()).exec();
        try {
            HttpResponse<String> response = post("/api/runs/" + runId + "/battles", newKey(), "");
            assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
            JsonNode replay = json(response);
            battleId = replay.get("battleId").asString();
            outcome = replay.get("outcome").asString();

            awaitTrue(Duration.ofSeconds(15), () -> (Integer) outboxRow(battleId).get("attempts") >= 1);

            Map<String, Object> pendingRow = outboxRow(battleId);
            assertThat(pendingRow.get("status")).isEqualTo("PENDING");
            assertThat(pendingRow.get("published_at")).isNull();
            assertThat((Integer) pendingRow.get("attempts")).isGreaterThanOrEqualTo(1);
            assertThat((String) pendingRow.get("last_error")).isNotBlank();
        } finally {
            kafka.getDockerClient().unpauseContainerCmd(kafka.getContainerId()).exec();
        }

        awaitTrue(Duration.ofSeconds(15), () -> "PUBLISHED".equals(outboxRow(battleId).get("status")));

        Map<String, Object> publishedRow = outboxRow(battleId);
        assertThat(publishedRow.get("status")).isEqualTo("PUBLISHED");
        assertThat(publishedRow.get("published_at")).isNotNull();
        assertThat(publishedRow.get("last_error")).isNull();
        assertThat((Integer) publishedRow.get("attempts")).isGreaterThanOrEqualTo(2);

        List<ConsumerRecord<String, String>> records = consumeForBattle(battleId, Duration.ofSeconds(10));
        assertThat(records).isNotEmpty();
        assertThat(records).allSatisfy(record -> {
            assertThat(record.key()).isEqualTo(battleId);
            JsonNode payload = JSON.readTree(record.value());
            assertThat(payload.get("schemaVersion").asInt()).isEqualTo(BattleRecorded.SCHEMA_VERSION);
            assertThat(payload.get("battleId").asString()).isEqualTo(battleId);
            assertThat(payload.get("runId").asString()).isEqualTo(runId);
            assertThat(payload.get("classCode").asString()).isEqualTo("EMO");
            assertThat(payload.get("outcome").asString()).isEqualTo(outcome);
        });
    }

    private long pendingOutboxCount() {
        return jdbc.sql("SELECT count(*) FROM analytics_outbox WHERE status = 'PENDING'")
                .query(Long.class)
                .single();
    }

    private Map<String, Object> outboxRow(String battleId) {
        return jdbc.sql("""
                        SELECT status, attempts, last_error, published_at
                        FROM analytics_outbox WHERE battle_id = ?::uuid""")
                .param(battleId)
                .query()
                .singleRow();
    }

    private List<ConsumerRecord<String, String>> consumeForBattle(String battleId, Duration timeout) {
        Properties props = new Properties();
        props.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers());
        props.put(ConsumerConfig.GROUP_ID_CONFIG, "outbox-relay-test-" + UUID.randomUUID());
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());

        List<ConsumerRecord<String, String>> matched = new ArrayList<>();
        try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(props)) {
            consumer.subscribe(List.of(TOPIC));
            Instant deadline = Instant.now().plus(timeout);
            Instant quietDeadline = null;
            while (Instant.now().isBefore(deadline)) {
                ConsumerRecords<String, String> batch = consumer.poll(Duration.ofMillis(200));
                for (ConsumerRecord<String, String> record : batch) {
                    if (battleId.equals(record.key())) {
                        matched.add(record);
                        quietDeadline = Instant.now().plusMillis(400);
                    }
                }
                if (quietDeadline != null && Instant.now().isAfter(quietDeadline)) {
                    break;
                }
            }
        }
        return matched;
    }

    private static void awaitTrue(Duration timeout, BooleanSupplier condition) {
        Instant deadline = Instant.now().plus(timeout);
        while (Instant.now().isBefore(deadline)) {
            if (condition.getAsBoolean()) {
                return;
            }
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("interrupted while awaiting condition", e);
            }
        }
        assertThat(condition.getAsBoolean()).as("condition did not become true within " + timeout).isTrue();
    }
}
