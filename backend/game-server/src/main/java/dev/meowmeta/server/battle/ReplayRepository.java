package dev.meowmeta.server.battle;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
@Repository
class ReplayRepository {
    private final JdbcClient jdbc;
    ReplayRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }
    void insert(BattleId battleId, RunId runId, Round round, String replayJson) {
        jdbc.sql("INSERT INTO battles (battle_id, run_id, round, replay) VALUES (?, ?, ?, ?)")
                .params(battleId.value(), runId.value(), round.value(), replayJson)
                .update();
    }
    Optional<String> find(BattleId battleId) {
        return jdbc.sql("SELECT replay FROM battles WHERE battle_id = ?").param(battleId.value()).query(String.class).optional();
    }
}
