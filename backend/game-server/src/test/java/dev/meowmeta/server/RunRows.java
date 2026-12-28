package dev.meowmeta.server;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Arranges a run's rows directly so each test starts from the exact state it names; the act and assert go over HTTP. */
public final class RunRows {
    private final JdbcClient jdbc;
    private final UUID runId;
    private final String idSuffix;

    RunRows(JdbcClient jdbc, String runId) {
        this.jdbc = jdbc;
        this.runId = UUID.fromString(runId);
        this.idSuffix = runId.substring(0, 8);
    }

    /** {@code instance_id} is unique across runs, so every arranged id is suffixed with the run's first 8 hex digits. */
    public String id(String name) {
        return name + idSuffix;
    }

    public RunRows gold(int gold) {
        jdbc.sql("UPDATE runs SET gold = ? WHERE run_id = ?").params(gold, runId).update();
        return this;
    }

    public RunRows round(int round) {
        jdbc.sql("UPDATE runs SET round = ? WHERE run_id = ?").params(round, runId).update();
        return this;
    }
    public RunRows hearts(int hearts) {
        jdbc.sql("UPDATE runs SET hearts = ? WHERE run_id = ?").params(hearts, runId).update();
        return this;
    }
    public RunRows trophies(int trophies) {
        jdbc.sql("UPDATE runs SET trophies = ? WHERE run_id = ?").params(trophies, runId).update();
        return this;
    }
    public RunRows phase(String phase) {
        jdbc.sql("UPDATE runs SET phase = ? WHERE run_id = ?").params(phase, runId).update();
        return this;
    }
    /** STATECHART 1 {@code RoundResult -> SubclassSelect} of a fresh run: Round {@code round}, no subclass yet. */
    public RunRows subclassSelect(int round) {
        return round(round).phase("SUBCLASS_SELECT");
    }
    /** STATECHART 1 {@code RoundResult -> VictoryChoice}: 10 trophies in {@code round}, still {@code IN_PROGRESS}. */
    public RunRows victoryChoice(int round) {
        jdbc.sql("UPDATE runs SET round = ?, trophies = 10, phase = 'VICTORY_CHOICE' WHERE run_id = ?").params(round, runId).update();
        return this;
    }
    public RunRows survival(int round, int trophies) {
        jdbc.sql("UPDATE runs SET round = ?, trophies = ?, status = 'SURVIVAL' WHERE run_id = ?").params(round, trophies, runId).update();
        return this;
    }
    public RunRows subclass(String subclassCode) {
        jdbc.sql("UPDATE runs SET subclass_code = ? WHERE run_id = ?").params(subclassCode, runId).update();
        return this;
    }
    public RunRows freeRolls(int freeRolls) {
        jdbc.sql("UPDATE runs SET free_rolls = ? WHERE run_id = ?").params(freeRolls, runId).update();
        return this;
    }
    public RunRows streaks(int winStreak, int lossStreak) {
        jdbc.sql("UPDATE runs SET win_streak = ?, loss_streak = ? WHERE run_id = ?").params(winStreak, lossStreak, runId).update();
        return this;
    }
    public RunRows lastBot(String botCode) {
        jdbc.sql("UPDATE runs SET last_bot_code = ? WHERE run_id = ?").params(botCode, runId).update();
        return this;
    }
    public RunRows seed(long seed) {
        jdbc.sql("UPDATE runs SET run_seed = ? WHERE run_id = ?").params(seed, runId).update();
        return this;
    }

    public RunRows offer(int slotIndex, String itemCode, boolean onSale, boolean reserved) {
        jdbc.sql("UPDATE run_shop_slots SET item_code = ?, on_sale = ?, reserved = ? WHERE run_id = ? AND slot_index = ?")
                .params(itemCode, onSale, reserved, runId, slotIndex)
                .update();
        return this;
    }

    public RunRows emptySlot(int slotIndex) {
        jdbc.sql("UPDATE run_shop_slots SET item_code = NULL, on_sale = NULL, reserved = false WHERE run_id = ? AND slot_index = ?")
                .params(runId, slotIndex)
                .update();
        return this;
    }

    public RunRows withoutItems() {
        jdbc.sql("DELETE FROM run_inventory WHERE run_id = ? AND kind = 'ITEM'").param(runId).update();
        return this;
    }

    public RunRows gridItem(String instanceId, String itemCode, int x, int y, int rotation) {
        return grid(instanceId, "ITEM", itemCode, x, y, rotation);
    }

    public RunRows gridBag(String instanceId, String bagCode, int x, int y, int rotation) {
        return grid(instanceId, "BAG", bagCode, x, y, rotation);
    }

    public RunRows storedItem(String instanceId, String itemCode) {
        return stored(instanceId, "ITEM", itemCode);
    }

    public RunRows storedBag(String instanceId, String bagCode) {
        return stored(instanceId, "BAG", bagCode);
    }

    public RunRows storedItems(String idPrefix, String itemCode, int count) {
        for (int index = 0; index < count; index++) {
            storedItem(idPrefix + "%02d".formatted(index), itemCode);
        }
        return this;
    }

    public String bagId(String bagCode) {
        return jdbc.sql("SELECT instance_id FROM run_inventory WHERE run_id = ? AND code = ?")
                .params(runId, bagCode)
                .query(String.class)
                .single();
    }

    private RunRows grid(String instanceId, String kind, String code, int x, int y, int rotation) {
        jdbc.sql("""
                        INSERT INTO run_inventory (instance_id, run_id, kind, code, location, anchor_x, anchor_y, rotation)
                        VALUES (?, ?, ?, ?, 'GRID', ?, ?, ?)""")
                .params(id(instanceId), runId, kind, code, x, y, rotation)
                .update();
        return this;
    }

    private RunRows stored(String instanceId, String kind, String code) {
        jdbc.sql("""
                        INSERT INTO run_inventory (instance_id, run_id, kind, code, location)
                        VALUES (?, ?, ?, ?, 'STORAGE')""")
                .params(id(instanceId), runId, kind, code)
                .update();
        return this;
    }
}
