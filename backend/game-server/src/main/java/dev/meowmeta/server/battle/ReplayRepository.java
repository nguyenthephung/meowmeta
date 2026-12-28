package dev.meowmeta.server.battle;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
@Repository
class ReplayRepository {
    private final JdbcClient jdbc;
    private final JsonMapper json;
    ReplayRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }
    void insert(BattleId battleId, RunId runId, Round round, String replayJson) {
        jdbc.sql("INSERT INTO battles (battle_id, run_id, round, replay) VALUES (?, ?, ?, ?)")
                .params(battleId.value(), runId.value(), round.value(), replayJson)
                .update();
    }
    Optional<BattleReplay> find(BattleId battleId) {
        return jdbc.sql("SELECT replay FROM battles WHERE battle_id = ?")
                .param(battleId.value())
                .query(String.class)
                .optional()
                .map(stored -> json.readValue(stored, BattleReplay.class));
    }
}
