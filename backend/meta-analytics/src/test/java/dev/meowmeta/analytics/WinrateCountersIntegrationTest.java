package dev.meowmeta.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.testcontainers.kafka.KafkaContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(WinrateCountersIntegrationTest.KafkaTestConfiguration.class)
class WinrateCountersIntegrationTest {
    private static final String TOPIC = "meowmeta.battle-recorded.v1";
    private static final String DLT_TOPIC = "meowmeta.battle-recorded.v1.dlt";
    private static final String BATTLES_METRIC = "meowmeta_battles_total";
    private static final String CRAFTED_METRIC = "meowmeta_crafted_item_battles_total";
    private static final String REJECTED_METRIC = "meowmeta_analytics_rejected_total";
    private static final Path VALID_FIXTURES_DIR = Path.of("../../docs/events/fixtures/valid");
    private static final Path INVALID_FIXTURES_DIR = Path.of("../../docs/events/fixtures/invalid");
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Pattern PROMETHEUS_LINE = Pattern.compile("^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\\{([^}]*)\\})?\\s+([0-9eE.+\\-]+)$");
    private static final Pattern LABEL_PAIR = Pattern.compile("([a-zA-Z_][a-zA-Z0-9_]*)=\"([^\"]*)\"");

    @LocalServerPort
    private int port;

    @Autowired
    private KafkaContainer kafka;

    @TestConfiguration(proxyBeanMethods = false)
    static class KafkaTestConfiguration {
        @Bean
        @ServiceConnection
        KafkaContainer kafka() {
            return new KafkaContainer("apache/kafka:3.8.0");
        }
    }

    private record SampleKey(String metric, Map<String, String> labels) {
        SampleKey {
            labels = Map.copyOf(new TreeMap<>(labels));
        }
    }

    @Test
    void actuatorExposesOnlyHealthAndPrometheusAndNoGameRest() {
        HttpResponse<String> health = get("/actuator/health");
        assertThat(health.statusCode()).as(health.body()).isEqualTo(200);
        assertThat(JSON.readTree(health.body()).get("status").asString()).isEqualTo("UP");

        HttpResponse<String> prometheus = get("/actuator/prometheus");
        assertThat(prometheus.statusCode()).as(prometheus.body()).isEqualTo(200);
        assertThat(scrapeMetrics()).containsKey(new SampleKey(REJECTED_METRIC, Map.of()));

        assertThat(get("/actuator/env").statusCode()).isEqualTo(404);
        assertThat(get("/actuator/beans").statusCode()).isEqualTo(404);
        assertThat(get("/actuator/metrics").statusCode()).isEqualTo(404);
        assertThat(get("/api/catalog").statusCode()).isEqualTo(404);
        assertThat(get("/api/runs").statusCode()).isEqualTo(404);
    }

    @Test
    void validFixturesIncrementWinrateCountersAndDeduplicateRepeatedBattleId() throws Exception {
        double rejectedBefore = rejectedCount(scrapeMetrics());
        List<Path> validFiles = listJsonFiles(VALID_FIXTURES_DIR);
        assertThat(validFiles).hasSize(4);

        try (KafkaProducer<String, String> producer = newProducer()) {
            for (Path file : validFiles) {
                String payload = Files.readString(file);
                String battleId = JSON.readTree(payload).get("battleId").asString();
                producer.send(new ProducerRecord<>(TOPIC, battleId, payload)).get();
            }
            producer.flush();
        }

        SampleKey chaosWin = battleKey("CHAOS", "NONE", "WIN", "BOT");
        SampleKey emoLoss = battleKey("EMO", "NIGHT_OWL", "LOSS", "GHOST");
        SampleKey techDraw = battleKey("TECH", "OVERCLOCKER", "DRAW", "GHOST");
        SampleKey richWin = battleKey("RICH", "GEM_MOGUL", "WIN", "BOT");

        awaitTrue(Duration.ofSeconds(15), () -> {
            Map<SampleKey, Double> metrics = scrapeMetrics();
            return metricValue(metrics, chaosWin) == 1.0
                    && metricValue(metrics, emoLoss) == 1.0
                    && metricValue(metrics, techDraw) == 1.0
                    && metricValue(metrics, richWin) == 1.0;
        });

        Map<SampleKey, Double> afterValid = scrapeMetrics();
        assertThat(metricValue(afterValid, chaosWin)).isEqualTo(1.0);
        assertThat(metricValue(afterValid, emoLoss)).isEqualTo(1.0);
        assertThat(metricValue(afterValid, techDraw)).isEqualTo(1.0);
        assertThat(metricValue(afterValid, richWin)).isEqualTo(1.0);

        assertThat(metricValue(afterValid, craftedKey("VENOM_KING_BANANA_CAT", "LOSS", "GHOST"))).isEqualTo(1.0);
        assertThat(metricValue(afterValid, craftedKey("ELECTRIC_FEATHER_DUSTER", "DRAW", "GHOST"))).isEqualTo(1.0);
        assertThat(metricValue(afterValid, craftedKey("GODLY_GAMING_GEAR", "DRAW", "GHOST"))).isEqualTo(1.0);
        assertThat(metricValue(afterValid, craftedKey("MIND_HACK_HUH_CAT", "DRAW", "GHOST"))).isEqualTo(1.0);
        assertThat(metricValue(afterValid, craftedKey("TYCOON_BELUGA", "WIN", "BOT"))).isEqualTo(1.0);
        assertThat(rejectedCount(afterValid)).isEqualTo(rejectedBefore);

        String duplicatePayload = Files.readString(VALID_FIXTURES_DIR.resolve("round18-rich-bot-win-crafted.json"));
        String duplicateBattleId = JSON.readTree(duplicatePayload).get("battleId").asString();
        String sentinelBattleId = UUID.randomUUID().toString();
        String sentinelPayload = buildValidEventJson(
                sentinelBattleId,
                UUID.randomUUID().toString(),
                7,
                "CHAOS",
                "DRIFT_KING",
                List.of("POP_CAT_FLAMETHROWER"),
                "WIN",
                "GHOST",
                "2026-12-31T03:20:00Z");

        try (KafkaProducer<String, String> producer = newProducer()) {
            producer.send(new ProducerRecord<>(TOPIC, duplicateBattleId, duplicatePayload)).get();
            producer.send(new ProducerRecord<>(TOPIC, sentinelBattleId, sentinelPayload)).get();
            producer.flush();
        }

        SampleKey sentinelBattle = battleKey("CHAOS", "DRIFT_KING", "WIN", "GHOST");
        awaitTrue(Duration.ofSeconds(15), () -> metricValue(scrapeMetrics(), sentinelBattle) == 1.0);

        Map<SampleKey, Double> afterDuplicate = scrapeMetrics();
        assertThat(metricValue(afterDuplicate, richWin)).isEqualTo(1.0);
        assertThat(metricValue(afterDuplicate, craftedKey("TYCOON_BELUGA", "WIN", "BOT"))).isEqualTo(1.0);
        assertThat(metricValue(afterDuplicate, craftedKey("POP_CAT_FLAMETHROWER", "WIN", "GHOST"))).isEqualTo(1.0);
        assertThat(rejectedCount(afterDuplicate)).isEqualTo(rejectedBefore);
        assertClosedLabelKeys(afterDuplicate);
    }

    @Test
    void invalidFixturesAndMalformedJsonRouteToDltWithoutMutatingWinrateCountersAndConsumerContinues() throws Exception {
        Map<SampleKey, Double> before = scrapeMetrics();
        Map<SampleKey, Double> battlesBefore = filterMetric(before, BATTLES_METRIC);
        Map<SampleKey, Double> craftedBefore = filterMetric(before, CRAFTED_METRIC);
        double rejectedBefore = rejectedCount(before);

        List<Path> invalidFiles = listJsonFiles(INVALID_FIXTURES_DIR);
        assertThat(invalidFiles).hasSize(14);

        Map<String, String> sentInvalid = new LinkedHashMap<>();
        for (Path file : invalidFiles) {
            sentInvalid.put(file.getFileName().toString(), Files.readString(file));
        }
        sentInvalid.put("malformed-non-json", "{not valid json");

        try (KafkaProducer<String, String> producer = newProducer()) {
            for (Map.Entry<String, String> entry : sentInvalid.entrySet()) {
                producer.send(new ProducerRecord<>(TOPIC, entry.getKey(), entry.getValue())).get();
            }
            producer.flush();
        }

        double expectedRejected = rejectedBefore + sentInvalid.size();
        awaitTrue(Duration.ofSeconds(15), () -> rejectedCount(scrapeMetrics()) == expectedRejected);

        Map<SampleKey, Double> afterInvalid = scrapeMetrics();
        assertThat(filterMetric(afterInvalid, BATTLES_METRIC)).isEqualTo(battlesBefore);
        assertThat(filterMetric(afterInvalid, CRAFTED_METRIC)).isEqualTo(craftedBefore);
        assertThat(rejectedCount(afterInvalid)).isEqualTo(expectedRejected);

        Map<String, String> dltRecords = consumeDlt(sentInvalid.size(), Duration.ofSeconds(15));
        assertThat(dltRecords).containsAllEntriesOf(sentInvalid);

        String recoveryBattleId = UUID.randomUUID().toString();
        String recoveryPayload = buildValidEventJson(
                recoveryBattleId,
                UUID.randomUUID().toString(),
                9,
                "EMO",
                "FATIGUE_MONARCH",
                List.of("SPICY_BANH_MI"),
                "WIN",
                "BOT",
                "2026-12-31T03:25:00Z");

        try (KafkaProducer<String, String> producer = newProducer()) {
            producer.send(new ProducerRecord<>(TOPIC, recoveryBattleId, recoveryPayload)).get();
            producer.flush();
        }

        SampleKey recoveryBattle = battleKey("EMO", "FATIGUE_MONARCH", "WIN", "BOT");
        awaitTrue(Duration.ofSeconds(15), () -> metricValue(scrapeMetrics(), recoveryBattle) == 1.0);

        Map<SampleKey, Double> afterRecovery = scrapeMetrics();
        assertThat(metricValue(afterRecovery, recoveryBattle)).isEqualTo(1.0);
        assertThat(metricValue(afterRecovery, craftedKey("SPICY_BANH_MI", "WIN", "BOT"))).isEqualTo(1.0);
        assertThat(rejectedCount(afterRecovery)).isEqualTo(expectedRejected);
    }

    private KafkaProducer<String, String> newProducer() {
        Properties props = new Properties();
        props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers());
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        props.put(ProducerConfig.ACKS_CONFIG, "all");
        return new KafkaProducer<>(props);
    }

    private Map<String, String> consumeDlt(int expectedCount, Duration timeout) {
        Properties props = new Properties();
        props.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers());
        props.put(ConsumerConfig.GROUP_ID_CONFIG, "meta-analytics-dlt-test-" + UUID.randomUUID());
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());

        Map<String, String> collected = new LinkedHashMap<>();
        try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(props)) {
            consumer.subscribe(List.of(DLT_TOPIC));
            Instant deadline = Instant.now().plus(timeout);
            while (Instant.now().isBefore(deadline) && collected.size() < expectedCount) {
                ConsumerRecords<String, String> batch = consumer.poll(Duration.ofMillis(200));
                for (ConsumerRecord<String, String> record : batch) {
                    collected.put(record.key(), record.value());
                }
            }
        }
        return collected;
    }

    private HttpResponse<String> get(String path) {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .GET()
                .build();
        try {
            return HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private Map<SampleKey, Double> scrapeMetrics() {
        HttpResponse<String> response = get("/actuator/prometheus");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        Map<SampleKey, Double> samples = new HashMap<>();
        for (String line : response.body().split("\n")) {
            String trimmed = line.trim();
            if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                continue;
            }
            Matcher matcher = PROMETHEUS_LINE.matcher(trimmed);
            if (!matcher.matches()) {
                continue;
            }
            String metric = matcher.group(1);
            String labelBlock = matcher.group(2);
            double value = Double.parseDouble(matcher.group(3));
            Map<String, String> labels = new TreeMap<>();
            if (labelBlock != null && !labelBlock.isEmpty()) {
                Matcher labelMatcher = LABEL_PAIR.matcher(labelBlock);
                while (labelMatcher.find()) {
                    labels.put(labelMatcher.group(1), labelMatcher.group(2));
                }
            }
            samples.put(new SampleKey(metric, labels), value);
        }
        return samples;
    }

    private static SampleKey battleKey(String classCode, String subclassCode, String outcome, String opponentKind) {
        return new SampleKey(BATTLES_METRIC, Map.of(
                "class_code", classCode,
                "subclass_code", subclassCode,
                "outcome", outcome,
                "opponent_kind", opponentKind));
    }

    private static SampleKey craftedKey(String itemCode, String outcome, String opponentKind) {
        return new SampleKey(CRAFTED_METRIC, Map.of(
                "item_code", itemCode,
                "outcome", outcome,
                "opponent_kind", opponentKind));
    }

    private static double metricValue(Map<SampleKey, Double> samples, SampleKey key) {
        return samples.getOrDefault(key, 0.0);
    }

    private static double rejectedCount(Map<SampleKey, Double> samples) {
        return metricValue(samples, new SampleKey(REJECTED_METRIC, Map.of()));
    }

    private static Map<SampleKey, Double> filterMetric(Map<SampleKey, Double> samples, String metricName) {
        Map<SampleKey, Double> filtered = new HashMap<>();
        for (Map.Entry<SampleKey, Double> entry : samples.entrySet()) {
            if (entry.getKey().metric().equals(metricName)) {
                filtered.put(entry.getKey(), entry.getValue());
            }
        }
        return filtered;
    }

    private static void assertClosedLabelKeys(Map<SampleKey, Double> samples) {
        for (SampleKey key : samples.keySet()) {
            if (BATTLES_METRIC.equals(key.metric())) {
                assertThat(key.labels().keySet()).containsExactlyInAnyOrder("class_code", "subclass_code", "outcome", "opponent_kind");
            } else if (CRAFTED_METRIC.equals(key.metric())) {
                assertThat(key.labels().keySet()).containsExactlyInAnyOrder("item_code", "outcome", "opponent_kind");
            } else if (REJECTED_METRIC.equals(key.metric())) {
                assertThat(key.labels()).isEmpty();
            }
        }
    }

    private static List<Path> listJsonFiles(Path directory) throws IOException {
        try (Stream<Path> files = Files.list(directory)) {
            return files.filter(path -> path.getFileName().toString().endsWith(".json"))
                    .sorted(Comparator.comparing(path -> path.getFileName().toString()))
                    .toList();
        }
    }

    private static String buildValidEventJson(
            String battleId,
            String runId,
            int round,
            String classCode,
            String subclassCode,
            List<String> craftedItemCodes,
            String outcome,
            String opponentKind,
            String recordedAt) {
        ObjectNode root = JSON.createObjectNode();
        root.put("schemaVersion", 1);
        root.put("battleId", battleId);
        root.put("runId", runId);
        root.put("round", round);
        root.put("classCode", classCode);
        root.put("subclassCode", subclassCode);
        ArrayNode items = root.putArray("craftedItemCodes");
        for (String itemCode : craftedItemCodes) {
            items.add(itemCode);
        }
        root.put("outcome", outcome);
        root.put("opponentKind", opponentKind);
        root.put("recordedAt", recordedAt);
        return JSON.writeValueAsString(root);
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
