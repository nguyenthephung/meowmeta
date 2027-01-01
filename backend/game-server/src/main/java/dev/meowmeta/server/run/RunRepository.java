package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.engine.craft.IngredientPair;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import dev.meowmeta.server.web.GuestId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.Set;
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
                        INSERT INTO runs (run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase, shop_rolls,
                            paid_shop_rolls, free_rolls, win_streak, loss_streak, income_base, income_interest, income_streak,
                            last_bot_code, subclass_code, guest_id)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(run.runId().value(), run.seed().value(), run.classCode().name(), run.round().value(),
                        run.hearts(), run.trophies(), run.gold(), run.status().name(), run.phase().name(), run.shopRolls(),
                        run.paidShopRolls(), run.freeRolls(), run.economy().winStreak(), run.economy().lossStreak(),
                        run.economy().lastIncome().base(), run.economy().lastIncome().interest(), run.economy().lastIncome().streak(),
                        lastBotCode(run), subclassCode(run), guestId(run))
                .update();
        for (OwnedPiece piece : snapshot.inventory()) {
            insertPiece(run.runId(), piece);
        }
        for (ShopSlot slot : snapshot.shop()) {
            jdbc.sql("""
                            INSERT INTO run_shop_slots (run_id, slot_index, item_code, on_sale, reserved)
                            VALUES (?, ?, ?, ?, ?)""")
                    .params(run.runId().value(), slot.slotIndex(), offerCode(slot), offerOnSale(slot), slot.reserved())
                    .update();
        }
    }
    Optional<RunSnapshot> find(RunId runId) {
        return jdbc.sql("""
                        SELECT run_id, run_seed, class_code, round, hearts, trophies, gold, status, phase, shop_rolls, paid_shop_rolls,
                            free_rolls, win_streak, loss_streak, income_base, income_interest, income_streak, last_bot_code, subclass_code,
                            guest_id
                        FROM runs WHERE run_id = ?""")
                .param(runId.value())
                .query((row, index) -> run(row))
                .optional()
                .map(run -> new RunSnapshot(run, inventory(runId), shop(runId), locks(runId)));
    }

    Optional<GuestId> findGuestId(RunId runId) {
        return jdbc.sql("SELECT guest_id FROM runs WHERE run_id = ?")
                .param(runId.value())
                .query((row, index) -> Optional.ofNullable(row.getObject("guest_id", UUID.class)).map(GuestId::new))
                .optional()
                .flatMap(owner -> owner);
    }

    /** Writes {@code snapshot} over the stored run; pieces keep their acquisition order and pieces no longer owned are deleted. */
    void save(RunSnapshot snapshot) {
        Run run = snapshot.run();
        UUID runId = run.runId().value();
        jdbc.sql("""
                        UPDATE runs SET round = ?, hearts = ?, trophies = ?, gold = ?, status = ?, phase = ?, shop_rolls = ?,
                            paid_shop_rolls = ?, free_rolls = ?, win_streak = ?, loss_streak = ?, income_base = ?, income_interest = ?,
                            income_streak = ?, last_bot_code = ?, subclass_code = ?
                        WHERE run_id = ?""")
                .params(run.round().value(), run.hearts(), run.trophies(), run.gold(), run.status().name(), run.phase().name(),
                        run.shopRolls(), run.paidShopRolls(), run.freeRolls(), run.economy().winStreak(), run.economy().lossStreak(),
                        run.economy().lastIncome().base(), run.economy().lastIncome().interest(), run.economy().lastIncome().streak(),
                        lastBotCode(run), subclassCode(run), runId)
                .update();
        String[] owned = snapshot.inventory().stream().map(piece -> piece.id().value()).toArray(String[]::new);
        jdbc.sql("DELETE FROM run_inventory WHERE run_id = ? AND NOT (instance_id = ANY (?))").params(runId, owned).update();
        for (OwnedPiece piece : snapshot.inventory()) {
            upsertPiece(run.runId(), piece);
        }
        for (ShopSlot slot : snapshot.shop()) {
            jdbc.sql("UPDATE run_shop_slots SET item_code = ?, on_sale = ?, reserved = ? WHERE run_id = ? AND slot_index = ?")
                    .params(offerCode(slot), offerOnSale(slot), slot.reserved(), runId, slot.slotIndex())
                    .update();
        }
        jdbc.sql("DELETE FROM run_crafting_locks WHERE run_id = ?").param(runId).update();
        for (IngredientPair lock : snapshot.locks()) {
            jdbc.sql("""
                            INSERT INTO run_crafting_locks (run_id, primary_instance_id, secondary_instance_id)
                            VALUES (?, ?, ?)""")
                    .params(runId, lock.primary().value(), lock.secondary().value())
                    .update();
        }
    }
    private static String lastBotCode(Run run) {
        return run.lastBot().map(BotTemplate.Code::value).orElse(null);
    }
    private static String subclassCode(Run run) {
        return run.subclass().map(SubclassCode::value).orElse(null);
    }
    private static UUID guestId(Run run) {
        return run.guestId().map(GuestId::value).orElse(null);
    }
    private static String offerCode(ShopSlot slot) {
        return slot.offer().map(offer -> offer.itemCode().value()).orElse(null);
    }

    private static Boolean offerOnSale(ShopSlot slot) {
        return slot.offer().map(ShopOffer::onSale).orElse(null);
    }

    private void insertPiece(RunId runId, OwnedPiece piece) {
        writePiece(runId, piece, "");
    }

    private void upsertPiece(RunId runId, OwnedPiece piece) {
        writePiece(runId, piece, """
                 ON CONFLICT (instance_id) DO UPDATE
                SET location = EXCLUDED.location, anchor_x = EXCLUDED.anchor_x, anchor_y = EXCLUDED.anchor_y,
                    rotation = EXCLUDED.rotation""");
    }

    private void writePiece(RunId runId, OwnedPiece piece, String onConflict) {
        Optional<OwnedPiece.Location.Grid> grid = switch (piece.location()) {
            case OwnedPiece.Location.Grid onGrid -> Optional.of(onGrid);
            case OwnedPiece.Location.Storage stored -> Optional.empty();
        };
        jdbc.sql("""
                        INSERT INTO run_inventory (instance_id, run_id, kind, code, location, anchor_x, anchor_y, rotation)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)""" + onConflict)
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
    private Set<IngredientPair> locks(RunId runId) {
        return jdbc.sql("SELECT primary_instance_id, secondary_instance_id FROM run_crafting_locks WHERE run_id = ?")
                .param(runId.value())
                .query((row, index) -> new IngredientPair(new InstanceId(row.getString(1)), new InstanceId(row.getString(2))))
                .set();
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
                RunPhase.valueOf(row.getString("phase")),
                new RunEconomy(row.getInt("win_streak"), row.getInt("loss_streak"),
                        new RoundIncome(row.getInt("income_base"), row.getInt("income_interest"), row.getInt("income_streak"))),
                row.getInt("shop_rolls"),
                row.getInt("paid_shop_rolls"),
                row.getInt("free_rolls"),
                Optional.ofNullable(row.getString("last_bot_code")).map(BotTemplate.Code::new),
                Optional.ofNullable(row.getString("subclass_code")).map(SubclassCode::new),
                Optional.ofNullable(row.getObject("guest_id", UUID.class)).map(GuestId::new));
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
