package dev.meowmeta.server.shop;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ShopBuyIntegrationTest extends GameServerIntegrationTest {
    private static final String BUY = "shop/buy";

    @Test
    void t3_gdd2_5_buyIntoStorageChargesTheCatalogPriceAndEmptiesTheSlot() {
        String runId = createRun("CHAOS");
        rows(runId).offer(0, "DRIED_FISH", false, false);

        JsonNode bought = mutateOk(runId, BUY, storage(0));

        assertThat(bought.get("gold").asInt()).isEqualTo(11 - 3);
        assertThat(codes(bought.get("backpack").get("storage"))).containsExactly("DRIED_FISH");
        assertEmptySlot(bought, 0);
    }

    @Test
    void t3_gdd2_5_buyOnSaleIntoTheGridChargesTheSalePriceAndPlacesTheItem() {
        String runId = createRun("CHAOS");
        rows(runId).offer(1, "MOTORBIKE_HELMET", true, false);

        JsonNode bought = mutateOk(runId, BUY, grid(1, 2, 2, 0));

        assertThat(bought.get("gold").asInt()).isEqualTo(11 - 5 * 500 / 1_000);
        assertThat(bought.get("backpack").get("items")).anySatisfy(item -> {
            assertThat(item.get("itemCode").asString()).isEqualTo("MOTORBIKE_HELMET");
            assertThat(item.get("anchor").get("x").asInt()).isEqualTo(2);
            assertThat(item.get("anchor").get("y").asInt()).isEqualTo(2);
            assertThat(item.get("rotation").asInt()).isZero();
        });
        assertEmptySlot(bought, 1);
    }

    @Test
    void t3_gdd2_5_buyingAReservedSlotClearsItsReservation() {
        String runId = createRun("RICH");
        rows(runId).offer(4, "DRIED_FISH", false, true);

        assertEmptySlot(mutateOk(runId, BUY, storage(4)), 4);
    }

    @Test
    void t3_gdd2_1_aBagBoughtIntoStorageIsAStorageEntry() {
        String runId = createRun("EMO");
        rows(runId).offer(0, "LEATHER_POUCH", false, false);

        JsonNode bought = mutateOk(runId, BUY, storage(0));

        assertThat(bought.get("gold").asInt()).isEqualTo(11 - 4);
        assertThat(codes(bought.get("backpack").get("storage"))).containsExactly("LEATHER_POUCH");
    }

    @Test
    void t3_d3_aBagBoughtIntoTheGridOpensItsCells() {
        String runId = createRun("TECH");
        rows(runId).offer(0, "LEATHER_POUCH", false, false);

        JsonNode bought = mutateOk(runId, BUY, grid(0, 0, 0, 0));

        assertThat(codes(bought.get("backpack").get("bags"), "bagCode"))
                .containsExactlyInAnyOrder("STARTER_BACKPACK", "TECH_CHARGER_BACKPACK", "LEATHER_POUCH");
    }

    @Test
    void t3_gdd2_1_buyingABagIntoTheGridOntoAnotherBagIs422PlacementOverlapsBagAndLeavesGoldUnchanged() {
        String runId = createRun("TECH");
        rows(runId).offer(0, "LEATHER_POUCH", false, false);

        assertRejectedUnchanged(runId, BUY, grid(0, 2, 2, 0), 422, "PLACEMENT_OVERLAPS_BAG");
    }

    @Test
    void t3_statechart2_buyingOntoExactlyOneItemAutoSwapsItIntoStorage() {
        String runId = createRun("CHAOS");
        rows(runId).withoutItems().gridItem("dried001", "DRIED_FISH", 2, 2, 0).offer(0, "MOTORBIKE_HELMET", false, false);

        JsonNode bought = mutateOk(runId, BUY, grid(0, 2, 2, 0));

        assertThat(codes(bought.get("backpack").get("items"))).containsExactly("MOTORBIKE_HELMET");
        assertThat(codes(bought.get("backpack").get("storage"))).containsExactly("DRIED_FISH");
    }

    @Test
    void t3_gdd2_5_buyingAnEmptySlotIs422ShopSlotEmptyAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).emptySlot(3);

        assertRejectedUnchanged(runId, BUY, storage(3), 422, "SHOP_SLOT_EMPTY");
    }

    @Test
    void t3_gdd2_5_buyingWithLessGoldThanThePriceIs422NotEnoughGoldAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).gold(4).offer(0, "EL_GATO", false, false);

        assertRejectedUnchanged(runId, BUY, storage(0), 422, "NOT_ENOUGH_GOLD");
    }

    @Test
    void t3_gdd2_1_buyingAThirteenthStorageEntryIs422StorageFullAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).storedItems("fish", "DRIED_FISH", 11).storedBag("belt0001", "BELT_POUCH").offer(0, "HUH_CAT", false, false);

        assertRejectedUnchanged(runId, BUY, storage(0), 422, "STORAGE_FULL");
    }

    @Test
    void t3_f02_buyingOntoALockedCellIs422AndLeavesGoldUnchanged() {
        String runId = createRun("CHAOS");
        rows(runId).offer(0, "DRIED_FISH", false, false);

        assertRejectedUnchanged(runId, BUY, grid(0, 0, 0, 0), 422, "PLACEMENT_ON_LOCKED_CELL");
    }

    @Test
    void t3_f02_buyingOverTwoItemsIs422OverlapsMultipleAndLeavesGoldUnchanged() {
        String runId = createRun("CHAOS");
        rows(runId).offer(0, "MOTORBIKE_HELMET", false, false);

        assertRejectedUnchanged(runId, BUY, grid(0, 6, 2, 0), 422, "PLACEMENT_OVERLAPS_MULTIPLE");
    }

    @Test
    void t3_f02_buyingOffTheGridIs422OutOfBoundsAndLeavesGoldUnchanged() {
        String runId = createRun("CHAOS");
        rows(runId).offer(0, "MOTORBIKE_HELMET", false, false);

        assertRejectedUnchanged(runId, BUY, grid(0, 8, 2, 0), 422, "PLACEMENT_OUT_OF_BOUNDS");
    }

    @Test
    void t3_gdd7_3_buyReplayedWithTheSameIdempotencyKeyChargesOnce() {
        String runId = createRun("CHAOS");
        rows(runId).offer(0, "DRIED_FISH", false, false);
        String key = newKey();

        String once = post("/api/runs/" + runId + "/" + BUY, key, storage(0)).body();

        assertThat(post("/api/runs/" + runId + "/" + BUY, key, storage(0)).body()).isEqualTo(once);
        assertThat(run(runId).get("gold").asInt()).isEqualTo(8);
        assertThat(run(runId).get("backpack").get("storage").size()).isEqualTo(1);
    }

    static String storage(int slotIndex) {
        return "{\"slotIndex\":%d,\"destination\":{\"type\":\"STORAGE\"}}".formatted(slotIndex);
    }

    static String grid(int slotIndex, int x, int y, int rotation) {
        return "{\"slotIndex\":%d,\"destination\":{\"type\":\"GRID\",\"anchor\":{\"x\":%d,\"y\":%d},\"rotation\":%d}}"
                .formatted(slotIndex, x, y, rotation);
    }

    private static void assertEmptySlot(JsonNode state, int slotIndex) {
        JsonNode slot = state.get("shop").get("slots").get(slotIndex);
        assertThat(slot.has("offer")).isFalse();
        assertThat(slot.get("reserved").asBoolean()).isFalse();
    }
}
