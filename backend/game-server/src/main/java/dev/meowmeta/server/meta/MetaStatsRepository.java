package dev.meowmeta.server.meta;

import dev.meowmeta.server.analytics.BattleRecorded;
import dev.meowmeta.server.api.MetaStatsResponse;
import dev.meowmeta.server.api.MetaStatsResponse.ClassStat;
import dev.meowmeta.server.api.MetaStatsResponse.CraftedItemStat;
import dev.meowmeta.server.api.MetaStatsResponse.OpponentKind;
import dev.meowmeta.server.api.MetaStatsResponse.SubclassStat;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class MetaStatsRepository {
    private final JdbcClient jdbc;

    MetaStatsRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    MetaStatsResponse aggregate(OpponentKind opponentKind, int minSamples, Instant cachedAt) {
        String filterClause = opponentKind == OpponentKind.ALL
                ? ""
                : " AND (payload::jsonb ->> 'opponentKind') = ?";
        Object[] params = opponentKind == OpponentKind.ALL
                ? new Object[] {BattleRecorded.TOPIC}
                : new Object[] {BattleRecorded.TOPIC, opponentKind.name()};

        long totalBattles = jdbc.sql("SELECT COUNT(*) FROM analytics_outbox WHERE topic = ?" + filterClause)
                .params(params)
                .query(Long.class)
                .single();

        List<ClassStat> classes = jdbc.sql("""
                        SELECT
                            p ->> 'classCode' AS class_code,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') AS wins,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'LOSS') AS losses,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'DRAW') AS draws,
                            COUNT(*) AS battles
                        FROM (
                            SELECT payload::jsonb AS p
                            FROM analytics_outbox
                            WHERE topic = ?""" + filterClause + """
                        ) rows
                        GROUP BY class_code
                        ORDER BY (COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') * 1000 / COUNT(*)) DESC,
                            battles DESC, class_code ASC""")
                .params(params)
                .query((row, index) -> classStat(row))
                .list();

        List<SubclassStat> subclasses = jdbc.sql("""
                        SELECT
                            p ->> 'subclassCode' AS subclass_code,
                            MIN(p ->> 'classCode') AS class_code,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') AS wins,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'LOSS') AS losses,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'DRAW') AS draws,
                            COUNT(*) AS battles
                        FROM (
                            SELECT payload::jsonb AS p
                            FROM analytics_outbox
                            WHERE topic = ?""" + filterClause + """
                        ) rows
                        WHERE p ->> 'subclassCode' IS NOT NULL
                          AND p ->> 'subclassCode' <> 'NONE'
                        GROUP BY subclass_code
                        ORDER BY (COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') * 1000 / COUNT(*)) DESC,
                            battles DESC, subclass_code ASC""")
                .params(params)
                .query((row, index) -> subclassStat(row))
                .list();

        List<CraftedItemStat> craftedItems = jdbc.sql("""
                        SELECT
                            item_code,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') AS wins,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'LOSS') AS losses,
                            COUNT(*) FILTER (WHERE p ->> 'outcome' = 'DRAW') AS draws,
                            COUNT(*) AS battles
                        FROM (
                            SELECT payload::jsonb AS p
                            FROM analytics_outbox
                            WHERE topic = ?""" + filterClause + """
                        ) rows
                        CROSS JOIN LATERAL jsonb_array_elements_text(p -> 'craftedItemCodes') AS item_code
                        GROUP BY item_code
                        ORDER BY (COUNT(*) FILTER (WHERE p ->> 'outcome' = 'WIN') * 1000 / COUNT(*)) DESC,
                            battles DESC, item_code ASC""")
                .params(params)
                .query((row, index) -> craftedItemStat(row))
                .list();

        return new MetaStatsResponse(
                totalBattles,
                minSamples,
                opponentKind,
                cachedAt.toString(),
                classes,
                subclasses,
                craftedItems);
    }

    private static ClassStat classStat(ResultSet row) throws SQLException {
        long wins = row.getLong("wins");
        long battles = row.getLong("battles");
        return new ClassStat(
                row.getString("class_code"),
                wins,
                row.getLong("losses"),
                row.getLong("draws"),
                battles,
                MetaStatsResponse.winratePermille(wins, battles));
    }

    private static SubclassStat subclassStat(ResultSet row) throws SQLException {
        long wins = row.getLong("wins");
        long battles = row.getLong("battles");
        return new SubclassStat(
                row.getString("subclass_code"),
                row.getString("class_code"),
                wins,
                row.getLong("losses"),
                row.getLong("draws"),
                battles,
                MetaStatsResponse.winratePermille(wins, battles));
    }

    private static CraftedItemStat craftedItemStat(ResultSet row) throws SQLException {
        long wins = row.getLong("wins");
        long battles = row.getLong("battles");
        return new CraftedItemStat(
                row.getString("item_code"),
                wins,
                row.getLong("losses"),
                row.getLong("draws"),
                battles,
                MetaStatsResponse.winratePermille(wins, battles));
    }
}
