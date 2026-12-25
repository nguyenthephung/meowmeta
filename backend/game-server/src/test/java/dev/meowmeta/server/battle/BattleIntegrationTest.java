package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import tools.jackson.databind.JsonNode;
abstract class BattleIntegrationTest extends GameServerIntegrationTest {
    static final String BATTLES = "battles";
    static final long MATCHMAKING_DOMAIN = 2;
    static final long BATTLE_DOMAIN = 3;
    static final List<String> CLASS_CODES = List.of("CHAOS", "RICH", "EMO", "TECH");
    HttpResponse<String> fight(String runId, String idempotencyKey) {
        return post("/api/runs/" + runId + "/" + BATTLES, idempotencyKey, "");
    }
    JsonNode fightOk(String runId) {
        HttpResponse<String> response = fight(runId, newKey());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return json(response);
    }
    /** Ghosts outlive the tests that stored them, so a test that needs a known candidate list starts its round empty. */
    void noGhostsInRound(int round) {
        jdbc.sql("DELETE FROM ghosts WHERE round = ?").param(round).update();
    }
    /** Stores a ghost of {@code classCode} for {@code round} the way the game does: that run fights in that round. */
    JsonNode ghostFightsIn(int round, String classCode, Consumer<RunRows> arrange) {
        String ghostRun = createRun(classCode);
        RunRows rows = rows(ghostRun).round(round);
        arrange.accept(rows);
        return fightOk(ghostRun);
    }
    long countFor(String table, String runId) {
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE run_id = ?::uuid").param(runId).query(Long.class).single();
    }
    /** GDD 1.3 {@code subSeed(domain, round, n)} written from the formula, independent of the server's implementation. */
    static long subSeed(long runSeed, long domain, int round, int n) {
        long tag = (domain << 48) + ((long) round << 32) + n;
        return new SeededRng(runSeed ^ tag).next();
    }
    /** GDD 1.3: {@code draw mod n}, where draw is the first draw of {@code SeededRng(subSeed(2, round, 0))}. */
    static int matchmakingPick(long runSeed, int round, int n) {
        return (int) Long.remainderUnsigned(new SeededRng(subSeed(runSeed, MATCHMAKING_DOMAIN, round, 0)).next(), n);
    }
    static long seedPicking(int round, int n, int index) {
        long seed = 1;
        while (matchmakingPick(seed, round, n) != index) {
            seed++;
        }
        return seed;
    }
    static int maxHp(int round) {
        return 25 + (round - 1) * 5;
    }
    static JsonNode battleStarted(JsonNode replay) {
        JsonNode first = replay.get("events").get(0);
        assertThat(first.get("type").asString()).isEqualTo("BattleStarted");
        return first;
    }
    static JsonNode battleEnded(JsonNode replay) {
        JsonNode events = replay.get("events");
        JsonNode last = events.get(events.size() - 1);
        assertThat(last.get("type").asString()).isEqualTo("BattleEnded");
        return last;
    }
    static List<String> anchored(JsonNode placements, String codeField) {
        List<String> anchored = new ArrayList<>();
        for (JsonNode placement : placements) {
            JsonNode anchor = placement.get("anchor");
            anchored.add(placement.get(codeField).asString() + "@" + anchor.get("x").asInt() + "," + anchor.get("y").asInt());
        }
        return anchored;
    }
    static List<String> instanceIds(JsonNode state) {
        List<String> ids = new ArrayList<>();
        state.get("backpack").get("items").forEach(item -> ids.add(item.get("itemInstanceId").asString()));
        state.get("backpack").get("storage").forEach(stored -> ids.add(stored.get("instanceId").asString()));
        return ids;
    }
}
