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
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
@Repository
class GhostRepository {
    /** Ghosts of {@code round} from other runs, optionally only those within {@code maxGap} trophies of {@code trophies}. */
    record Candidates(Round round, RunId fighter, Optional<TrophyBand> band) {
        record TrophyBand(int trophies, int maxGap) {
        }
        static Candidates sameRound(Round round, RunId fighter) {
            return new Candidates(round, fighter, Optional.empty());
        }
        static Candidates nearTrophies(Round round, RunId fighter, int trophies, int maxGap) {
            return new Candidates(round, fighter, Optional.of(new TrophyBand(trophies, maxGap)));
        }
        private String from() {
            return "FROM ghosts WHERE round = ? AND run_id <> ?" + band.map(near -> " AND abs(trophies - ?) <= ?").orElse("");
        }
        private List<Object> params() {
            List<Object> params = new ArrayList<>(List.of(round.value(), fighter.value()));
            band.ifPresent(near -> params.addAll(List.of(near.trophies(), near.maxGap())));
            return params;
        }
    }
    private final JdbcClient jdbc;
    GhostRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }
    void insert(GhostSnapshot ghost) {
        long ghostId = jdbc.sql("INSERT INTO ghosts (run_id, round, class_code, trophies, gold) VALUES (?, ?, ?, ?, ?) RETURNING ghost_id")
                .params(ghost.runId().value(), ghost.round().value(), ghost.classCode().name(), ghost.trophies(), ghost.gold())
                .query(Long.class)
                .single();
        List<OwnedPiece> pieces = ghost.pieces();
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
    int count(Candidates candidates) {
        return jdbc.sql("SELECT count(*) " + candidates.from()).params(candidates.params()).query(Integer.class).single();
    }
    /** The {@code index}-th candidate in stored order, oldest first. */
    GhostSnapshot candidate(Candidates candidates, int index) {
        record Stored(long ghostId, RunId runId, ClassCode classCode, int trophies, int gold) {
        }
        List<Object> params = new ArrayList<>(candidates.params());
        params.add(index);
        Stored stored = jdbc.sql("SELECT ghost_id, run_id, class_code, trophies, gold " + candidates.from() + " ORDER BY ghost_id OFFSET ? LIMIT 1")
                .params(params)
                .query((row, rowNumber) -> new Stored(row.getLong("ghost_id"), new RunId(row.getObject("run_id", UUID.class)),
                        ClassCode.valueOf(row.getString("class_code")), row.getInt("trophies"), row.getInt("gold")))
                .single();
        List<OwnedPiece> pieces = jdbc.sql("""
                        SELECT instance_id, kind, code, anchor_x, anchor_y, rotation
                        FROM ghost_pieces WHERE ghost_id = ? ORDER BY piece_order""")
                .param(stored.ghostId())
                .query((row, rowNumber) -> piece(row))
                .list();
        return new GhostSnapshot(stored.runId(), stored.classCode(), candidates.round(), stored.trophies(), stored.gold(), pieces);
    }
    private static OwnedPiece piece(ResultSet row) throws SQLException {
        return new OwnedPiece(
                new InstanceId(row.getString("instance_id")),
                OwnedPiece.Kind.valueOf(row.getString("kind")),
                new ItemCode(row.getString("code")),
                new OwnedPiece.Location.Grid(new Cell(row.getInt("anchor_x"), row.getInt("anchor_y")), Rotation.ofDegrees(row.getInt("rotation"))));
    }
}
