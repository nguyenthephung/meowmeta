package dev.meowmeta.server.analytics;

import dev.meowmeta.server.battle.BattleId;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Repository
public class AnalyticsOutbox {
    public record PendingEntry(long outboxId, BattleId battleId, String topic, String payload) {
        public PendingEntry {
            Objects.requireNonNull(battleId, "battleId");
            Objects.requireNonNull(topic, "topic");
            Objects.requireNonNull(payload, "payload");
        }
    }

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final String topic;

    AnalyticsOutbox(
            JdbcClient jdbc,
            JsonMapper json,
            @Value("${meowmeta.analytics.topic:" + BattleRecorded.TOPIC + "}") String topic) {
        this.jdbc = jdbc;
        this.json = json;
        this.topic = Objects.requireNonNull(topic, "topic");
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(BattleRecorded event) {
        String payload = json.writeValueAsString(event);
        jdbc.sql("INSERT INTO analytics_outbox (battle_id, topic, payload) VALUES (?, ?, ?)")
                .params(event.battleId().value(), topic, payload)
                .update();
    }

    List<PendingEntry> claimPending(int batchSize) {
        return jdbc.sql("""
                        SELECT outbox_id, battle_id, topic, payload
                        FROM analytics_outbox
                        WHERE status = 'PENDING'
                        ORDER BY created_at ASC, outbox_id ASC
                        LIMIT ?
                        FOR UPDATE SKIP LOCKED""")
                .param(batchSize)
                .query((row, index) -> new PendingEntry(
                        row.getLong(1),
                        new BattleId(row.getObject(2, UUID.class)),
                        row.getString(3),
                        row.getString(4)))
                .list();
    }

    void markPublished(long outboxId) {
        jdbc.sql("""
                        UPDATE analytics_outbox
                        SET status = 'PUBLISHED', attempts = attempts + 1, last_error = NULL, published_at = now()
                        WHERE outbox_id = ?""")
                .param(outboxId)
                .update();
    }

    void recordFailure(long outboxId, String error) {
        jdbc.sql("""
                        UPDATE analytics_outbox
                        SET attempts = attempts + 1, last_error = ?
                        WHERE outbox_id = ?""")
                .params(error, outboxId)
                .update();
    }
}
