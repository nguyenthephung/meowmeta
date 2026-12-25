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
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
/** Ghost snapshots in stored order ({@code ghost_id}), which GDD 1.3 matchmaking indexes into. */
@Repository
class GhostRepository {
    private static final String CANDIDATES = "FROM ghosts WHERE round = ? AND run_id <> ?";
    private final JdbcClient jdbc;
    GhostRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }
    void insert(GhostSnapshot ghost) {
        long ghostId = jdbc.sql("INSERT INTO ghosts (run_id, round, class_code) VALUES (?, ?, ?) RETURNING ghost_id")
                .params(ghost.runId().value(), ghost.round().value(), ghost.classCode().name())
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
    /** GDD 1.3 candidates: ghosts of {@code round} stored by any run other than {@code fighter}. */
    int countCandidates(Round round, RunId fighter) {
        return jdbc.sql("SELECT count(*) " + CANDIDATES).params(round.value(), fighter.value()).query(Integer.class).single();
    }
    /** The {@code index}-th candidate, oldest first. */
    GhostSnapshot candidate(Round round, RunId fighter, int index) {
        record Stored(long ghostId, RunId runId, ClassCode classCode) {
        }
        Stored stored = jdbc.sql("SELECT ghost_id, run_id, class_code " + CANDIDATES + " ORDER BY ghost_id OFFSET ? LIMIT 1")
                .params(round.value(), fighter.value(), index)
                .query((row, rowNumber) -> new Stored(
                        row.getLong("ghost_id"), new RunId(row.getObject("run_id", UUID.class)), ClassCode.valueOf(row.getString("class_code"))))
                .single();
        List<OwnedPiece> pieces = jdbc.sql("""
                        SELECT instance_id, kind, code, anchor_x, anchor_y, rotation
                        FROM ghost_pieces WHERE ghost_id = ? ORDER BY piece_order""")
                .param(stored.ghostId())
                .query((row, rowNumber) -> piece(row))
                .list();
        return new GhostSnapshot(stored.runId(), stored.classCode(), round, pieces);
    }
    private static OwnedPiece piece(ResultSet row) throws SQLException {
        return new OwnedPiece(
                new InstanceId(row.getString("instance_id")),
                OwnedPiece.Kind.valueOf(row.getString("kind")),
                new ItemCode(row.getString("code")),
                new OwnedPiece.Location.Grid(new Cell(row.getInt("anchor_x"), row.getInt("anchor_y")), Rotation.ofDegrees(row.getInt("rotation"))));
    }
}
