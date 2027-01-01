package dev.meowmeta.server.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.battle.BattleId;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.IllegalTransactionStateException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class BattleOutboxIntegrationTest extends GameServerIntegrationTest {
    private static final String TOPIC = "meowmeta.battle-recorded.v1";
    private static final Pattern CANONICAL_UUID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");
    private static final Pattern UTC_RFC_3339 = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,9})?Z$");
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Path FIXTURES_DIR = Path.of("../../docs/events/fixtures/valid");

    @Autowired
    private AnalyticsOutbox outbox;

    @MockitoBean
    private OutboxRelay outboxRelay;

    @Test
    void fightWritesPendingBattleRecordedOutboxRowMatchingContractFixture() throws Exception {
        jdbc.sql("DELETE FROM ghosts WHERE round BETWEEN 1 AND 2").update();
        String runId = createRun("CHAOS");

        HttpResponse<String> response = post("/api/runs/" + runId + "/battles", newKey(), "");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        JsonNode replay = json(response);
        String battleId = replay.get("battleId").asString();

        Map<String, Object> row = jdbc.sql("""
                        SELECT battle_id, topic, payload, status, attempts, last_error, published_at
                        FROM analytics_outbox WHERE battle_id = ?::uuid""")
                .param(battleId)
                .query()
                .singleRow();

        assertThat(row.get("battle_id")).isEqualTo(UUID.fromString(battleId));
        assertThat(row.get("topic")).isEqualTo(TOPIC);
        assertThat(row.get("status")).isEqualTo("PENDING");
        assertThat(row.get("attempts")).isEqualTo(0);
        assertThat(row.get("last_error")).isNull();
        assertThat(row.get("published_at")).isNull();

        JsonNode payload = JSON.readTree((String) row.get("payload"));
        assertThat(payload.get("battleId").asString()).matches(CANONICAL_UUID).isEqualTo(battleId);
        assertThat(payload.get("runId").asString()).matches(CANONICAL_UUID).isEqualTo(runId);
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
    void fightExtractsDistinctSortedCraftedGridItemsBeforeAutoCraftAndExcludesStorage() {
        jdbc.sql("DELETE FROM ghosts WHERE round BETWEEN 4 AND 6").update();
        String ghostRun = createRun("RICH");
        rows(ghostRun).round(5)
                .gridItem("sane0001", "SUPREME_GIGACHAD_CAT", 2, 2, 0)
                .gridItem("sane0002", "GALAXY_NYAN_CAT", 4, 2, 0);
        assertThat(post("/api/runs/" + ghostRun + "/battles", newKey(), "").statusCode()).isEqualTo(201);

        String runId = createRun("EMO");
        rows(runId).round(5).subclass("NIGHT_OWL").withoutItems()
                .gridItem("venom01", "VENOM_KING_BANANA_CAT", 2, 2, 0)
                .gridItem("venom02", "VENOM_KING_BANANA_CAT", 3, 2, 0)
                .gridItem("flame01", "POP_CAT_FLAMETHROWER", 4, 2, 0)
                .gridItem("sandal1", "HONEYCOMB_SANDAL", 6, 2, 0)
                .gridItem("rubygem", "RUBY_GEM", 7, 2, 0)
                .storedItem("beluga1", "TYCOON_BELUGA");

        HttpResponse<String> response = post("/api/runs/" + runId + "/battles", newKey(), "");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        JsonNode replay = json(response);
        assertThat(codes(replay.get("crafted"), "resultItemCode")).containsExactly("SACRED_FLAME_SANDAL");

        String battleId = replay.get("battleId").asString();
        String payloadText = jdbc.sql("SELECT payload FROM analytics_outbox WHERE battle_id = ?::uuid")
                .param(battleId)
                .query(String.class)
                .single();
        JsonNode payload = JSON.readTree(payloadText);

        assertThat(payload.get("schemaVersion").asInt()).isEqualTo(1);
        assertThat(payload.get("battleId").asString()).isEqualTo(battleId);
        assertThat(payload.get("runId").asString()).isEqualTo(runId);
        assertThat(payload.get("round").asInt()).isEqualTo(5);
        assertThat(payload.get("classCode").asString()).isEqualTo("EMO");
        assertThat(payload.get("subclassCode").asString()).isEqualTo("NIGHT_OWL");
        assertThat(payload.get("opponentKind").asString()).isEqualTo("GHOST");
        assertThat(payload.get("outcome").asString()).isEqualTo(replay.get("outcome").asString());
        assertThat(payload.get("craftedItemCodes"))
                .extracting(JsonNode::asString)
                .containsExactly("POP_CAT_FLAMETHROWER", "VENOM_KING_BANANA_CAT");
    }

    @Test
    void idempotentFightReplayDoesNotInsertSecondOutboxRow() {
        String runId = createRun("TECH");
        String key = newKey();

        HttpResponse<String> first = post("/api/runs/" + runId + "/battles", key, "");
        HttpResponse<String> second = post("/api/runs/" + runId + "/battles", key, "");

        assertThat(first.statusCode()).isEqualTo(201);
        assertThat(second.statusCode()).isEqualTo(201);
        assertThat(second.body()).isEqualTo(first.body());

        String battleId = json(first).get("battleId").asString();
        long count = jdbc.sql("SELECT count(*) FROM analytics_outbox WHERE battle_id = ?::uuid")
                .param(battleId)
                .query(Long.class)
                .single();
        assertThat(count).isEqualTo(1);
    }

    @Test
    void rejectedFightWritesNoOutboxRow() {
        String runId = createRun("RICH");
        rows(runId).subclassSelect(5);
        long before = jdbc.sql("SELECT count(*) FROM analytics_outbox").query(Long.class).single();

        assertProblem(post("/api/runs/" + runId + "/battles", newKey(), ""), 422, "WRONG_PHASE");

        long after = jdbc.sql("SELECT count(*) FROM analytics_outbox").query(Long.class).single();
        assertThat(after).isEqualTo(before);
    }

    @Test
    void enqueueOutsideTransactionIsRejected() {
        BattleRecorded event = new BattleRecorded(
                BattleRecorded.SCHEMA_VERSION,
                BattleId.random(),
                RunId.random(),
                new Round(1),
                ClassCode.CHAOS,
                BattleRecorded.SubclassLabel.None.INSTANCE,
                List.of(),
                BattleOutcome.WIN,
                BattleReplay.Opponent.Kind.BOT,
                Instant.now());

        assertThatThrownBy(() -> outbox.enqueue(event))
                .isInstanceOf(IllegalTransactionStateException.class);
    }
}
