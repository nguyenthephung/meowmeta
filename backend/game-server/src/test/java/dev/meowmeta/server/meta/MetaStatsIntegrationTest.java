package dev.meowmeta.server.meta;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.analytics.BattleRecorded;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.redisson.api.RedissonClient;
import org.redisson.client.codec.StringCodec;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

class MetaStatsIntegrationTest extends GameServerIntegrationTest {
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    private RedissonClient redisson;

    @BeforeEach
    void clearAnalyticsAndCache() {
        jdbc.sql("DELETE FROM analytics_outbox").update();
        clearMetaCache();
    }

    @Test
    void aggregatesClassesSubclassesAndCraftedItemsAcrossOpponentFilters() {
        insertOutboxRow(1, "CHAOS", "NONE", List.of(), "WIN", "BOT");
        insertOutboxRow(2, "CHAOS", "FLAME_CAT", List.of("POP_CAT_FLAMETHROWER"), "WIN", "GHOST");
        insertOutboxRow(3, "CHAOS", "FLAME_CAT", List.of("POP_CAT_FLAMETHROWER", "VENOM_KING_BANANA_CAT"), "LOSS", "GHOST");
        insertOutboxRow(4, "EMO", "NIGHT_OWL", List.of("VENOM_KING_BANANA_CAT"), "DRAW", "GHOST");
        insertOutboxRow(5, "RICH", "NONE", List.of(), "LOSS", "BOT");

        HttpResponse<String> allResponse = get("/api/meta/stats");
        assertThat(allResponse.statusCode()).as(allResponse.body()).isEqualTo(200);
        JsonNode all = json(allResponse);
        assertThat(all.get("totalBattles").asInt()).isEqualTo(5);
        assertThat(all.get("minSamples").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(all.get("opponentKind").asString()).isEqualTo("ALL");
        assertThat(Instant.parse(all.get("cachedAt").asString())).isNotNull();

        assertStat(findByCode(all.get("classes"), "classCode", "CHAOS"), 2, 1, 0, 3, 666);
        assertStat(findByCode(all.get("classes"), "classCode", "EMO"), 0, 0, 1, 1, 0);
        assertStat(findByCode(all.get("classes"), "classCode", "RICH"), 0, 1, 0, 1, 0);

        assertThat(all.get("subclasses")).hasSize(2);
        JsonNode flameCat = findByCode(all.get("subclasses"), "subclassCode", "FLAME_CAT");
        assertThat(flameCat.get("classCode").asString()).isEqualTo("CHAOS");
        assertStat(flameCat, 1, 1, 0, 2, 500);
        JsonNode nightOwl = findByCode(all.get("subclasses"), "subclassCode", "NIGHT_OWL");
        assertThat(nightOwl.get("classCode").asString()).isEqualTo("EMO");
        assertStat(nightOwl, 0, 0, 1, 1, 0);

        assertStat(findByCode(all.get("craftedItems"), "itemCode", "POP_CAT_FLAMETHROWER"), 1, 1, 0, 2, 500);
        assertStat(findByCode(all.get("craftedItems"), "itemCode", "VENOM_KING_BANANA_CAT"), 0, 1, 1, 2, 0);

        HttpResponse<String> ghostResponse = get("/api/meta/stats?opponentKind=GHOST");
        assertThat(ghostResponse.statusCode()).as(ghostResponse.body()).isEqualTo(200);
        JsonNode ghost = json(ghostResponse);
        assertThat(ghost.get("totalBattles").asInt()).isEqualTo(3);
        assertThat(ghost.get("opponentKind").asString()).isEqualTo("GHOST");
        assertStat(findByCode(ghost.get("classes"), "classCode", "CHAOS"), 1, 1, 0, 2, 500);
        assertStat(findByCode(ghost.get("classes"), "classCode", "EMO"), 0, 0, 1, 1, 0);
        assertThat(ghost.get("classes")).hasSize(2);

        HttpResponse<String> botResponse = get("/api/meta/stats?opponentKind=BOT");
        assertThat(botResponse.statusCode()).as(botResponse.body()).isEqualTo(200);
        JsonNode bot = json(botResponse);
        assertThat(bot.get("totalBattles").asInt()).isEqualTo(2);
        assertThat(bot.get("opponentKind").asString()).isEqualTo("BOT");
        assertStat(findByCode(bot.get("classes"), "classCode", "CHAOS"), 1, 0, 0, 1, 1000);
        assertStat(findByCode(bot.get("classes"), "classCode", "RICH"), 0, 1, 0, 1, 0);
        assertThat(bot.get("subclasses")).isEmpty();
        assertThat(bot.get("craftedItems")).isEmpty();
    }

    @Test
    void cachesResultInRedisForSixtySecondsPerOpponentKind() {
        insertOutboxRow(1, "TECH", "CYBER_HACKER", List.of("LASER_POINTER_MK2"), "WIN", "GHOST");

        HttpResponse<String> first = get("/api/meta/stats?opponentKind=ALL");
        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        JsonNode firstJson = json(first);
        assertThat(firstJson.get("totalBattles").asInt()).isEqualTo(1);

        String cachedPayload = redisson.<String>getBucket("meta:stats:ALL", StringCodec.INSTANCE).get();
        assertThat(cachedPayload).isNotNull();
        long ttlMs = redisson.getBucket("meta:stats:ALL", StringCodec.INSTANCE).remainTimeToLive();
        assertThat(ttlMs).isBetween(1_000L, 60_000L);

        insertOutboxRow(2, "TECH", "CYBER_HACKER", List.of("LASER_POINTER_MK2"), "LOSS", "GHOST");

        HttpResponse<String> second = get("/api/meta/stats?opponentKind=ALL");
        assertThat(second.statusCode()).as(second.body()).isEqualTo(200);
        JsonNode secondJson = json(second);
        assertThat(secondJson.get("totalBattles").asInt()).isEqualTo(1);
        assertThat(secondJson.get("cachedAt").asString()).isEqualTo(firstJson.get("cachedAt").asString());

        HttpResponse<String> ghostFresh = get("/api/meta/stats?opponentKind=GHOST");
        assertThat(ghostFresh.statusCode()).as(ghostFresh.body()).isEqualTo(200);
        assertThat(json(ghostFresh).get("totalBattles").asInt()).isEqualTo(2);

        clearMetaCache();
        HttpResponse<String> afterEvict = get("/api/meta/stats?opponentKind=ALL");
        assertThat(afterEvict.statusCode()).as(afterEvict.body()).isEqualTo(200);
        assertThat(json(afterEvict).get("totalBattles").asInt()).isEqualTo(2);
    }

    @Test
    void rejectsInvalidOpponentKindWith400ValidationFailed() {
        assertProblem(get("/api/meta/stats?opponentKind=INVALID"), 400, "VALIDATION_FAILED");
    }

    private void clearMetaCache() {
        for (String kind : List.of("ALL", "GHOST", "BOT")) {
            redisson.getBucket("meta:stats:" + kind, StringCodec.INSTANCE).delete();
        }
    }

    private void insertOutboxRow(
            int round,
            String classCode,
            String subclassCode,
            List<String> craftedItems,
            String outcome,
            String opponentKind) {
        UUID runId = UUID.randomUUID();
        UUID battleId = UUID.randomUUID();
        jdbc.sql("""
                        INSERT INTO runs (run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase, income_base)
                        VALUES (?, 1, ?, ?, 5, 0, 10, 'IN_PROGRESS', 'SHOP', 7)""")
                .params(runId, classCode, round)
                .update();
        jdbc.sql("INSERT INTO battles (battle_id, run_id, round, replay) VALUES (?, ?, ?, '{}')")
                .params(battleId, runId, round)
                .update();

        ObjectNode payload = JSON.createObjectNode();
        payload.put("schemaVersion", BattleRecorded.SCHEMA_VERSION);
        payload.put("battleId", battleId.toString());
        payload.put("runId", runId.toString());
        payload.put("round", round);
        payload.put("classCode", classCode);
        payload.put("subclassCode", subclassCode);
        ArrayNode items = payload.putArray("craftedItemCodes");
        craftedItems.forEach(items::add);
        payload.put("outcome", outcome);
        payload.put("opponentKind", opponentKind);
        payload.put("recordedAt", Instant.now().toString());

        jdbc.sql("INSERT INTO analytics_outbox (battle_id, topic, payload) VALUES (?, ?, ?)")
                .params(battleId, BattleRecorded.TOPIC, JSON.writeValueAsString(payload))
                .update();
    }

    private static JsonNode findByCode(JsonNode list, String field, String code) {
        for (JsonNode entry : list) {
            if (entry.get(field).asString().equals(code)) {
                return entry;
            }
        }
        throw new AssertionError(field + "=" + code + " not found in " + list);
    }

    private static void assertStat(JsonNode stat, int wins, int losses, int draws, int battles, int winratePermille) {
        assertThat(stat.get("wins").asInt()).isEqualTo(wins);
        assertThat(stat.get("losses").asInt()).isEqualTo(losses);
        assertThat(stat.get("draws").asInt()).isEqualTo(draws);
        assertThat(stat.get("battles").asInt()).isEqualTo(battles);
        assertThat(stat.get("winratePermille").asInt()).isEqualTo(winratePermille);
    }
}
