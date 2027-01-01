package dev.meowmeta.server.battle;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
class GhostRepository {
    private static final int MIN_ROUND = 1;
    private static final int MAX_ROUND = 18;

    /** Candidate pool of ghosts matching {@code balanceVersion}, excluding the fighter's own run while preserving {@code SEED_BOT} rows with {@code run_id IS NULL}. */
    record Candidates(String balanceVersion, RoundScope scope, RunId fighter, Optional<TrophyBand> band) {
        sealed interface RoundScope {
            record Exact(Round round) implements RoundScope {
                public Exact {
                    Objects.requireNonNull(round, "round");
                }
            }

            record Adjacent(Round excludedRound, int minRound, int maxRound) implements RoundScope {
                public Adjacent {
                    Objects.requireNonNull(excludedRound, "excludedRound");
                }
            }
        }

        record TrophyBand(int trophies, int maxGap) {
        }

        Candidates {
            Objects.requireNonNull(balanceVersion, "balanceVersion");
            Objects.requireNonNull(scope, "scope");
            Objects.requireNonNull(fighter, "fighter");
            Objects.requireNonNull(band, "band");
        }

        static Candidates nearTrophies(String balanceVersion, Round round, RunId fighter, int trophies, int maxGap) {
            return new Candidates(balanceVersion, new RoundScope.Exact(round), fighter, Optional.of(new TrophyBand(trophies, maxGap)));
        }

        static Candidates sameRound(String balanceVersion, Round round, RunId fighter) {
            return new Candidates(balanceVersion, new RoundScope.Exact(round), fighter, Optional.empty());
        }

        static Candidates adjacentRounds(String balanceVersion, Round round, RunId fighter) {
            int minRound = Math.max(MIN_ROUND, round.value() - 1);
            int maxRound = Math.min(MAX_ROUND, round.value() + 1);
            return new Candidates(balanceVersion, new RoundScope.Adjacent(round, minRound, maxRound), fighter, Optional.empty());
        }

        private String from() {
            String roundClause = switch (scope) {
                case RoundScope.Exact ignored -> "round = ?";
                case RoundScope.Adjacent ignored -> "round BETWEEN ? AND ? AND round <> ?";
            };
            return "FROM ghosts WHERE balance_version = ? AND " + roundClause + " AND (run_id IS NULL OR run_id <> ?)"
                    + band.map(near -> " AND abs(trophies - ?) <= ?").orElse("");
        }

        private List<Object> params() {
            List<Object> params = new ArrayList<>();
            params.add(balanceVersion);
            switch (scope) {
                case RoundScope.Exact exact -> params.add(exact.round().value());
                case RoundScope.Adjacent adjacent -> {
                    params.add(adjacent.minRound());
                    params.add(adjacent.maxRound());
                    params.add(adjacent.excludedRound().value());
                }
            }
            params.add(fighter.value());
            band.ifPresent(near -> params.addAll(List.of(near.trophies(), near.maxGap())));
            return params;
        }
    }

    private final JdbcClient jdbc;

    GhostRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void insert(GhostSnapshot ghost) {
        long ghostId = jdbc.sql("""
                        INSERT INTO ghosts (run_id, round, class_code, trophies, gold, balance_version, source, seed_key)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        RETURNING ghost_id""")
                .params(
                        ghost.runId().map(RunId::value).orElse(null),
                        ghost.round().value(),
                        ghost.classCode().name(),
                        ghost.trophies(),
                        ghost.gold(),
                        ghost.balanceVersion(),
                        ghost.source().name(),
                        ghost.seedKey().orElse(null))
                .query(Long.class)
                .single();
        insertPieces(ghostId, ghost.pieces());
    }

    @Transactional
    boolean insertSeedIfAbsent(GhostSnapshot ghost) {
        if (!(ghost.origin() instanceof GhostSnapshot.Origin.SeedBot seedBot)) {
            throw new IllegalArgumentException("insertSeedIfAbsent accepts SEED_BOT snapshots only: " + ghost.origin());
        }
        Optional<Long> ghostId = jdbc.sql("""
                        INSERT INTO ghosts (run_id, round, class_code, trophies, gold, balance_version, source, seed_key)
                        VALUES (NULL, ?, ?, ?, ?, ?, 'SEED_BOT', ?)
                        ON CONFLICT (seed_key) WHERE seed_key IS NOT NULL DO NOTHING
                        RETURNING ghost_id""")
                .params(
                        ghost.round().value(),
                        ghost.classCode().name(),
                        ghost.trophies(),
                        ghost.gold(),
                        ghost.balanceVersion(),
                        seedBot.seedKey())
                .query(Long.class)
                .optional();
        if (ghostId.isEmpty()) {
            return false;
        }
        insertPieces(ghostId.get(), ghost.pieces());
        return true;
    }

    int count(Candidates candidates) {
        return jdbc.sql("SELECT count(*) " + candidates.from()).params(candidates.params()).query(Integer.class).single();
    }

    GhostSnapshot candidate(Candidates candidates, int index) {
        record Stored(
                long ghostId,
                GhostSnapshot.Origin origin,
                String balanceVersion,
                ClassCode classCode,
                Round round,
                int trophies,
                int gold) {
        }
        List<Object> params = new ArrayList<>(candidates.params());
        params.add(index);
        Stored stored = jdbc.sql(
                "SELECT ghost_id, run_id, seed_key, source, balance_version, round, class_code, trophies, gold "
                        + candidates.from() + " ORDER BY ghost_id OFFSET ? LIMIT 1")
                .params(params)
                .query((row, rowNumber) -> new Stored(
                        row.getLong("ghost_id"),
                        origin(row),
                        row.getString("balance_version"),
                        ClassCode.valueOf(row.getString("class_code")),
                        new Round(row.getInt("round")),
                        row.getInt("trophies"),
                        row.getInt("gold")))
                .single();
        List<OwnedPiece> pieces = jdbc.sql("""
                        SELECT instance_id, kind, code, anchor_x, anchor_y, rotation
                        FROM ghost_pieces WHERE ghost_id = ? ORDER BY piece_order""")
                .param(stored.ghostId())
                .query((row, rowNumber) -> piece(row))
                .list();
        return new GhostSnapshot(
                stored.origin(),
                stored.balanceVersion(),
                stored.classCode(),
                stored.round(),
                stored.trophies(),
                stored.gold(),
                pieces);
    }

    private void insertPieces(long ghostId, List<OwnedPiece> pieces) {
        for (int order = 0; order < pieces.size(); order++) {
            OwnedPiece piece = pieces.get(order);
            OwnedPiece.Location.Grid grid = (OwnedPiece.Location.Grid) piece.location();
            jdbc.sql("""
                            INSERT INTO ghost_pieces (ghost_id, piece_order, instance_id, kind, code, anchor_x, anchor_y, rotation)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)""")
                    .params(ghostId, order, piece.id().value(), piece.kind().name(), piece.code().value(),
                            grid.anchor().x(), grid.anchor().y(), grid.rotation().degrees())
                    .update();
        }
    }

    private static GhostSnapshot.Origin origin(ResultSet row) throws SQLException {
        return switch (GhostSnapshot.Source.valueOf(row.getString("source"))) {
            case PLAYER -> new GhostSnapshot.Origin.Player(new RunId(row.getObject("run_id", UUID.class)));
            case SEED_BOT -> new GhostSnapshot.Origin.SeedBot(row.getString("seed_key"));
        };
    }

    private static OwnedPiece piece(ResultSet row) throws SQLException {
        return new OwnedPiece(
                new InstanceId(row.getString("instance_id")),
                OwnedPiece.Kind.valueOf(row.getString("kind")),
                new ItemCode(row.getString("code")),
                new OwnedPiece.Location.Grid(new Cell(row.getInt("anchor_x"), row.getInt("anchor_y")), Rotation.ofDegrees(row.getInt("rotation"))));
    }
}
