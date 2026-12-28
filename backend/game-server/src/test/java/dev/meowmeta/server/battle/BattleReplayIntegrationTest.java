package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.RunLock;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.yaml.snakeyaml.Yaml;
import tools.jackson.databind.JsonNode;
class BattleReplayIntegrationTest extends BattleIntegrationTest {
    @Autowired
    private RedissonClient redisson;
    @Test
    void t4_gdd7_3_fightReplayedWithTheSameIdempotencyKeyReturnsTheSameBattleAndFightsOnce() {
        String runId = createRun("EMO");
        String key = newKey();
        HttpResponse<String> first = fight(runId, key);
        HttpResponse<String> replay = fight(runId, key);
        assertThat(first.statusCode()).as(first.body()).isEqualTo(201);
        assertThat(replay.statusCode()).isEqualTo(201);
        assertThat(replay.body()).isEqualTo(first.body());
        assertThat(json(replay).get("battleId")).isEqualTo(json(first).get("battleId"));
        assertThat(countFor("battles", runId)).isEqualTo(1);
        assertThat(countFor("ghosts", runId)).isEqualTo(1);
        assertThat(run(runId).get("round").asInt()).isEqualTo(2);
    }
    @Test
    void t3_apiContract_getReplayReturnsExactlyThePublicReplayFieldsWithTheFightReplyValues() {
        JsonNode fought = fightOk(createRun("TECH"));
        HttpResponse<String> stored = get("/api/battles/" + fought.get("battleId").asString() + "/replay");
        assertThat(stored.statusCode()).as(stored.body()).isEqualTo(200);
        assertThat(stored.headers().firstValue("Content-Type")).hasValueSatisfying(
                contentType -> assertThat(contentType).startsWith("application/json"));
        JsonNode replay = json(stored);
        assertThat(new ArrayList<>(replay.propertyNames())).containsExactlyInAnyOrderElementsOf(publicReplayContractFields())
                .doesNotContain("runId", "crafted", "outcome", "trophyDelta", "heartsRemaining", "runStatus");
        for (String field : publicReplayContractFields()) {
            assertThat(replay.get(field)).as(field).isEqualTo(fought.get(field));
        }
    }
    @Test
    void t3_aMalformedBattleIdIs400ValidationFailed() {
        assertProblem(get("/api/battles/not-a-uuid/replay"), 400, "VALIDATION_FAILED");
    }
    @Test
    void gdd62_storedReplayCarriesHeroFinalsThornsSplitAndStaminaAndRepeatsByteForByte() {
        HttpResponse<String> fought = fight(createRun("CHAOS"), newKey());
        assertThat(fought.statusCode()).as(fought.body()).isEqualTo(201);
        String replayPath = "/api/battles/" + json(fought).get("battleId").asString() + "/replay";

        HttpResponse<String> first = get(replayPath);
        HttpResponse<String> second = get(replayPath);

        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        assertThat(second.body()).isEqualTo(first.body());
        JsonNode replay = json(first);
        JsonNode ended = battleEnded(replay);
        for (String hero : List.of("leftFinal", "rightFinal")) {
            assertThat(ended.get(hero).propertyNames()).containsExactly("hp", "block", "milliStamina");
        }
        List<JsonNode> events = new ArrayList<>();
        replay.get("events").forEach(events::add);
        assertThat(events).filteredOn(event -> event.get("type").asString().equals("ItemTriggered"))
                .isNotEmpty()
                .allSatisfy(event -> assertThat(event.get("milliStaminaAfter").isIntegralNumber()).isTrue());
        assertThat(events).filteredOn(event -> event.get("type").asString().equals("AttackResolved"))
                .isNotEmpty()
                .allSatisfy(event -> {
                    assertThat(event.get("thornsBlockAbsorbed").isIntegralNumber()).isTrue();
                    assertThat(event.get("thornsHpLost").isIntegralNumber()).isTrue();
                });
    }

    @SuppressWarnings("unchecked")
    private static Set<String> publicReplayContractFields() {
        try (InputStream contract = Files.newInputStream(Path.of("../../docs/API_CONTRACT.yaml"))) {
            Map<String, Object> root = new Yaml().load(contract);
            Map<String, Object> schemas = (Map<String, Object>) ((Map<String, Object>) root.get("components")).get("schemas");
            Map<String, Object> publicReplay = (Map<String, Object>) schemas.get("PublicReplay");
            return ((Map<String, Object>) publicReplay.get("properties")).keySet();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
    @Test
    void t4_anUnknownBattleReplayIs404NotFound() {
        assertProblem(get("/api/battles/" + UUID.randomUUID() + "/replay"), 404, "NOT_FOUND");
    }
    @Test
    void t4_fightingAnUnknownRunIs404NotFound() {
        assertProblem(fight(UUID.randomUUID().toString(), newKey()), 404, "NOT_FOUND");
    }
    @Test
    void t4_gdd7_3_fightWithoutAnIdempotencyKeyIs400ValidationFailedAndChangesNothing() {
        String runId = createRun("CHAOS");
        String before = get("/api/runs/" + runId).body();
        assertProblem(fight(runId, null), 400, "VALIDATION_FAILED");
        assertThat(get("/api/runs/" + runId).body()).isEqualTo(before);
        assertThat(countFor("battles", runId)).isZero();
    }
    @Test
    void t4_gdd7_3_fightWhileTheRunLockIsHeldIs409RunLockedAndChangesNothing() {
        String runId = createRun("RICH");
        RLock lock = redisson.getLock(RunLock.key(RunId.of(runId)));
        lock.lock();
        try {
            assertRejectedUnchanged(runId, BATTLES, "", 409, "RUN_LOCKED");
        } finally {
            lock.unlock();
        }
        assertThat(countFor("battles", runId)).isZero();
        assertThat(countFor("ghosts", runId)).isZero();
    }
}
