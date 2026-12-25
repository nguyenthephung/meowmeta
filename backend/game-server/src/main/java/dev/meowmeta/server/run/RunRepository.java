package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
@Repository
class RunRepository {
    private static final String GRID = "GRID";
    private static final String STORAGE = "STORAGE";
    private final JdbcClient jdbc;
    private final ShopRoller shop;
    RunRepository(JdbcClient jdbc, ShopRoller shop) {
        this.jdbc = jdbc;
        this.shop = shop;
    }
    void insert(RunSnapshot snapshot) {
        Run run = snapshot.run();
        jdbc.sql("""
                        INSERT INTO runs (run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(run.runId().value(), run.seed().value(), run.classCode().name(), run.round().value(),
                        run.hearts(), run.trophies(), run.gold(), run.status().name(), run.phase().name())
                .update();
        for (OwnedPiece piece : snapshot.inventory()) {
            insertPiece(run.runId(), piece);
        }
        for (ShopSlot slot : snapshot.shop()) {
            jdbc.sql("""
                            INSERT INTO run_shop_slots (run_id, slot_index, item_code, on_sale, reserved)
                            VALUES (?, ?, ?, ?, ?)""")
                    .params(run.runId().value(), slot.slotIndex(),
                            slot.offer().map(offer -> offer.itemCode().value()).orElse(null),
                            slot.offer().map(offer -> offer.onSale()).orElse(null),
                            slot.reserved())
                    .update();
        }
    }
    Optional<RunSnapshot> find(RunId runId) {
        return jdbc.sql("""
                        SELECT run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase
                        FROM runs WHERE run_id = ?""")
                .param(runId.value())
                .query((row, index) -> run(row))
                .optional()
                .map(run -> new RunSnapshot(run, inventory(runId), shop(runId)));
    }
    private void insertPiece(RunId runId, OwnedPiece piece) {
        Optional<OwnedPiece.Location.Grid> grid = switch (piece.location()) {
            case OwnedPiece.Location.Grid onGrid -> Optional.of(onGrid);
            case OwnedPiece.Location.Storage stored -> Optional.empty();
        };
        jdbc.sql("""
                        INSERT INTO run_inventory (instance_id, run_id, kind, code, location, anchor_x, anchor_y, rotation)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(piece.id().value(), runId.value(), piece.kind().name(), piece.code().value(),
                        grid.isPresent() ? GRID : STORAGE,
                        grid.map(cell -> cell.anchor().x()).orElse(null),
                        grid.map(cell -> cell.anchor().y()).orElse(null),
                        grid.map(cell -> cell.rotation().degrees()).orElse(null))
                .update();
    }
    private List<OwnedPiece> inventory(RunId runId) {
        return jdbc.sql("""
                        SELECT instance_id, kind, code, location, anchor_x, anchor_y, rotation
                        FROM run_inventory WHERE run_id = ? ORDER BY acquired_order""")
                .param(runId.value())
                .query((row, index) -> piece(row))
                .list();
    }
    private List<ShopSlot> shop(RunId runId) {
        return jdbc.sql("SELECT slot_index, item_code, on_sale, reserved FROM run_shop_slots WHERE run_id = ? ORDER BY slot_index")
                .param(runId.value())
                .query((row, index) -> shopSlot(row))
                .list();
    }
    private static Run run(ResultSet row) throws SQLException {
        return new Run(
                new RunId(row.getObject("run_id", UUID.class)),
                new RunSeed(row.getLong("run_seed")),
                ClassCode.valueOf(row.getString("class_code")),
                new Round(row.getInt("round")),
                row.getInt("hearts"),
                row.getInt("trophies"),
                row.getInt("gold"),
                RunStatus.valueOf(row.getString("status")),
                RunPhase.valueOf(row.getString("phase")));
    }
    private static OwnedPiece piece(ResultSet row) throws SQLException {
        OwnedPiece.Location location = switch (row.getString("location")) {
            case GRID -> new OwnedPiece.Location.Grid(
                    new Cell(row.getInt("anchor_x"), row.getInt("anchor_y")), Rotation.ofDegrees(row.getInt("rotation")));
            case STORAGE -> new OwnedPiece.Location.Storage();
            default -> throw new IllegalStateException("unknown inventory location " + row.getString("location"));
        };
        return new OwnedPiece(
                new InstanceId(row.getString("instance_id")),
                OwnedPiece.Kind.valueOf(row.getString("kind")),
                new ItemCode(row.getString("code")),
                location);
    }
    private ShopSlot shopSlot(ResultSet row) throws SQLException {
        String itemCode = row.getString("item_code");
        Optional<ShopOffer> offer = itemCode == null
                ? Optional.empty()
                : Optional.of(shop.offer(new ItemCode(itemCode), row.getBoolean("on_sale")));
        return new ShopSlot(row.getInt("slot_index"), offer, row.getBoolean("reserved"));
    }
}
