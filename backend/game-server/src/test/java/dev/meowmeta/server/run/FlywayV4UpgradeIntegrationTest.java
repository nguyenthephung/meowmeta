package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import java.util.Map;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
class FlywayV4UpgradeIntegrationTest extends GameServerIntegrationTest {
    private static final String SCHEMA = "v3_upgrade";
    @Autowired
    private DataSource dataSource;
    @Test
    void t0b_flywayV4UpgradesAPopulatedV3DatabaseAndBackfillsIncomeAndGhostTrophies() {
        jdbc.sql("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE").update();
        flyway("3").migrate();
        UUID runId = UUID.randomUUID();
        jdbc.sql("""
                        INSERT INTO v3_upgrade.runs (run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase, paid_rolls)
                        VALUES (?, 42, 'EMO', 3, 4, 1, 13, 'IN_PROGRESS', 'SHOP', 2)""")
                .params(runId)
                .update();
        jdbc.sql("INSERT INTO v3_upgrade.battles (battle_id, run_id, round, replay) VALUES (?, ?, 1, ?), (?, ?, 2, ?)")
                .params(UUID.randomUUID(), runId, "{\"outcome\":\"WIN\"}", UUID.randomUUID(), runId, "{\"outcome\":\"LOSS\"}")
                .update();
        jdbc.sql("INSERT INTO v3_upgrade.ghosts (run_id, round, class_code) VALUES (?, 1, 'EMO'), (?, 2, 'EMO'), (?, 3, 'EMO')")
                .params(runId, runId, runId)
                .update();
        flyway("latest").migrate();
        Map<String, Object> run = jdbc.sql("""
                        SELECT shop_rolls, free_rolls, win_streak, loss_streak, income_base, income_interest, income_streak, last_bot_code
                        FROM v3_upgrade.runs WHERE run_id = ?""")
                .param(runId)
                .query()
                .singleRow();
        assertThat(run).containsEntry("shop_rolls", 2).containsEntry("free_rolls", 0).containsEntry("win_streak", 0)
                .containsEntry("loss_streak", 0).containsEntry("income_base", 13).containsEntry("income_interest", 0)
                .containsEntry("income_streak", 0).containsEntry("last_bot_code", null);
        assertThat(jdbc.sql("SELECT trophies FROM v3_upgrade.ghosts WHERE run_id = ? ORDER BY round").param(runId)
                .query(Integer.class).list()).containsExactly(0, 1, 1);
        jdbc.sql("DROP SCHEMA " + SCHEMA + " CASCADE").update();
    }
    private Flyway flyway(String target) {
        return Flyway.configure().dataSource(dataSource).schemas(SCHEMA).locations("classpath:db/migration").target(target).load();
    }
}
