package dev.meowmeta.server.grid;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class GridPlaceIntegrationTest extends GameServerIntegrationTest {
    private static final String PLACE = "grid/place";

    @Test
    void t3_d3_placingAGridItemOnFreeOpenCellsMovesIt() {
        String runId = createRun("CHAOS");
        String popCat = instanceOf(run(runId), "POP_CAT");

        JsonNode placed = mutateOk(runId, PLACE, place(popCat, 2, 2, 90));

        JsonNode item = placement(placed, "items", "itemInstanceId", popCat);
        assertThat(item.get("anchor").get("x").asInt()).isEqualTo(2);
        assertThat(item.get("anchor").get("y").asInt()).isEqualTo(2);
        assertThat(item.get("rotation").asInt()).isEqualTo(90);
    }

    @Test
    void t3_gdd2_1_placingAStoredItemTakesItOutOfStorage() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).storedItem("dried001", "DRIED_FISH");

        JsonNode placed = mutateOk(runId, PLACE, place(rows.id("dried001"), 3, 3, 0));

        assertThat(placed.get("backpack").get("storage").isEmpty()).isTrue();
        assertThat(codes(placed.get("backpack").get("items"))).contains("DRIED_FISH");
    }

    @Test
    void t3_statechart2_placingOntoExactlyOneItemMovesTheOldItemIntoStorage() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems().gridItem("dried001", "DRIED_FISH", 2, 2, 0).storedItem("helmet01", "MOTORBIKE_HELMET");

        JsonNode placed = mutateOk(runId, PLACE, place(rows.id("helmet01"), 2, 2, 0));

        assertThat(codes(placed.get("backpack").get("items"))).containsExactly("MOTORBIKE_HELMET");
        assertThat(codes(placed.get("backpack").get("storage"))).containsExactly("DRIED_FISH");
    }

    @Test
    void t3_d3_anItemMayMoveOntoCellsItCoveredBeforeWithoutSwappingItself() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems().gridItem("helmet01", "MOTORBIKE_HELMET", 2, 2, 0);

        JsonNode placed = mutateOk(runId, PLACE, place(rows.id("helmet01"), 3, 2, 0));

        assertThat(placement(placed, "items", "itemInstanceId", rows.id("helmet01")).get("anchor").get("x").asInt()).isEqualTo(3);
        assertThat(placed.get("backpack").get("storage").isEmpty()).isTrue();
    }

    @Test
    void t3_statechart2_placingOverTwoItemsIs422OverlapsMultipleAndChangesNothing() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).storedItem("helmet01", "MOTORBIKE_HELMET");

        assertRejectedUnchanged(runId, PLACE, place(rows.id("helmet01"), 6, 2, 0), 422, "PLACEMENT_OVERLAPS_MULTIPLE");
    }

    @Test
    void t3_d3_placingOnALockedCellIs422PlacementOnLockedCellAndChangesNothing() {
        String runId = createRun("CHAOS");
        String popCat = instanceOf(run(runId), "POP_CAT");

        assertRejectedUnchanged(runId, PLACE, place(popCat, 0, 0, 0), 422, "PLACEMENT_ON_LOCKED_CELL");
    }

    @Test
    void t3_d3_placingOffTheGridIs422PlacementOutOfBoundsAndChangesNothing() {
        String runId = createRun("CHAOS");
        String sandal = instanceOf(run(runId), "HONEYCOMB_SANDAL");

        assertRejectedUnchanged(runId, PLACE, place(sandal, 2, 6, 0), 422, "PLACEMENT_OUT_OF_BOUNDS");
    }

    @Test
    void t3_gdd2_1_anAutoSwapThatWouldPutAThirteenthEntryInStorageIs422StorageFullAndChangesNothing() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems()
                .gridItem("dried001", "DRIED_FISH", 2, 2, 0)
                .gridItem("huhcat01", "HUH_CAT", 4, 2, 0)
                .storedItems("fish", "DRIED_FISH", 11)
                .storedBag("belt0001", "BELT_POUCH");

        assertRejectedUnchanged(runId, PLACE, place(rows.id("huhcat01"), 2, 2, 0), 422, "STORAGE_FULL");
    }

    @Test
    void t3_gdd2_1_anAutoSwapWithAnItemHeldFromAFullStorageKeepsTwelveEntries() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems()
                .gridItem("dried001", "DRIED_FISH", 2, 2, 0)
                .storedItems("fish", "DRIED_FISH", 11)
                .storedItem("helmet01", "MOTORBIKE_HELMET");

        JsonNode placed = mutateOk(runId, PLACE, place(rows.id("helmet01"), 2, 2, 0));

        assertThat(placed.get("backpack").get("storage").size()).isEqualTo(12);
        assertThat(codes(placed.get("backpack").get("items"))).containsExactly("MOTORBIKE_HELMET");
    }

    @Test
    void t3_aBagIdOnTheItemEndpointIs404NotFoundAndChangesNothing() {
        String runId = createRun("CHAOS");

        assertRejectedUnchanged(runId, PLACE, place(rows(runId).bagId("CHAOS_POTTY_BAG"), 2, 2, 0), 404, "NOT_FOUND");
    }

    @Test
    void t3_aRotationOutsideTheFourQuarterTurnsIs400ValidationFailedAndChangesNothing() {
        String runId = createRun("CHAOS");
        String popCat = instanceOf(run(runId), "POP_CAT");

        assertRejectedUnchanged(runId, PLACE, place(popCat, 2, 2, 45), 400, "VALIDATION_FAILED");
    }

    @Test
    void t3_gdd7_3_placeReplayedWithTheSameIdempotencyKeyReturnsTheStoredResponse() {
        String runId = createRun("CHAOS");
        String popCat = instanceOf(run(runId), "POP_CAT");
        String key = newKey();

        String once = post("/api/runs/" + runId + "/" + PLACE, key, place(popCat, 2, 2, 0)).body();

        assertThat(post("/api/runs/" + runId + "/" + PLACE, key, place(popCat, 2, 2, 0)).body()).isEqualTo(once);
        assertProblem(post("/api/runs/" + runId + "/" + PLACE, key, place(popCat, 3, 2, 0)), 409, "IDEMPOTENCY_KEY_REUSED");
    }

    static String place(String itemInstanceId, int x, int y, int rotation) {
        return "{\"itemInstanceId\":\"%s\",\"anchor\":{\"x\":%d,\"y\":%d},\"rotation\":%d}".formatted(itemInstanceId, x, y, rotation);
    }
}
