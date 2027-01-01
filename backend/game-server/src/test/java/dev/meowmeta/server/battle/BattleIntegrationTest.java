package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import dev.meowmeta.server.catalog.GameCatalog;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import tools.jackson.databind.JsonNode;
abstract class BattleIntegrationTest extends GameServerIntegrationTest {
    static final String BATTLES = "battles";
    static final long MATCHMAKING_DOMAIN = 2;
    static final long BATTLE_DOMAIN = 3;
    static final List<String> CLASS_CODES = List.of("CHAOS", "RICH", "EMO", "TECH");
    private static final Rules CATALOG_RULES = GameCatalog.load(Path.of("../../catalog")).catalog().rules();
    HttpResponse<String> fight(String runId, String idempotencyKey) {
        return post("/api/runs/" + runId + "/" + BATTLES, idempotencyKey, "");
    }
    JsonNode fightOk(String runId) {
        HttpResponse<String> response = fight(runId, newKey());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return json(response);
    }
    void noGhostsInRound(int round) {
        jdbc.sql("DELETE FROM ghosts WHERE round = ?").param(round).update();
    }
    void noGhostsNear(int round) {
        jdbc.sql("DELETE FROM ghosts WHERE round BETWEEN ? AND ?")
                .params(Math.max(1, round - 1), Math.min(18, round + 1))
                .update();
    }
    JsonNode ghostFightsIn(int round, String classCode, Consumer<RunRows> arrange) {
        String ghostRun = createRun(classCode);
        RunRows rows = rows(ghostRun).round(round);
        arrange.accept(rows);
        return fightOk(ghostRun);
    }
    JsonNode saneGhostFightsIn(int round, String classCode, Consumer<RunRows> arrange) {
        return ghostFightsIn(round, classCode, rows -> {
            saneBoard(rows);
            arrange.accept(rows);
        });
    }
    void seedEmptyGhostIn(int round, String classCode) {
        String ghostRun = createRun(classCode);
        long ghostId = jdbc.sql("""
                        INSERT INTO ghosts (run_id, round, class_code, trophies, gold, balance_version, source, seed_key)
                        VALUES (?::uuid, ?, ?, 0, 0, '6.5', 'PLAYER', NULL)
                        RETURNING ghost_id""")
                .params(ghostRun, round, classCode)
                .query(Long.class)
                .single();
        jdbc.sql("""
                        INSERT INTO ghost_pieces (ghost_id, piece_order, instance_id, kind, code, anchor_x, anchor_y, rotation)
                        VALUES (?, 0, 'emptybag1', 'BAG', 'STARTER_BACKPACK', 2, 2, 0)""")
                .param(ghostId)
                .update();
    }
    static RunRows saneBoard(RunRows rows) {
        return rows
                .gridItem("sane0001", "SUPREME_GIGACHAD_CAT", 2, 2, 0)
                .gridItem("sane0002", "GALAXY_NYAN_CAT", 4, 2, 0);
    }
    long countFor(String table, String runId) {
        return jdbc.sql("SELECT count(*) FROM " + table + " WHERE run_id = ?::uuid").param(runId).query(Long.class).single();
    }
    static long subSeedFromGddFormula(long runSeed, long domain, int round, int n) {
        long tag = (domain << 48) + ((long) round << 32) + n;
        return new SeededRng(runSeed ^ tag).next();
    }
    static int matchmakingPick(long runSeed, int round, int n) {
        return (int) Long.remainderUnsigned(new SeededRng(subSeedFromGddFormula(runSeed, MATCHMAKING_DOMAIN, round, 0)).next(), n);
    }
    static long seedPicking(int round, int n, int index) {
        long seed = 1;
        while (matchmakingPick(seed, round, n) != index) {
            seed++;
        }
        return seed;
    }
    static int maxHp(int round) {
        return CATALOG_RULES.heroHp().maxHp(round).value();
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
