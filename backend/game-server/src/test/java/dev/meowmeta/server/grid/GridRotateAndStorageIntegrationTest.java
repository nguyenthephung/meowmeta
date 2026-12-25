package dev.meowmeta.server.grid;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class GridRotateAndStorageIntegrationTest extends GameServerIntegrationTest {
    private static final String ROTATE = "grid/rotate";
    private static final String STORE = "grid/storage";

    @Test
    void t3_d3_rotatingAPlacedItemKeepsItsAnchor() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems().gridItem("sandal01", "HONEYCOMB_SANDAL", 2, 2, 0);

        JsonNode rotated = mutateOk(runId, ROTATE, rotate(rows.id("sandal01"), 90));

        JsonNode sandal = placement(rotated, "items", "itemInstanceId", rows.id("sandal01"));
        assertThat(sandal.get("rotation").asInt()).isEqualTo(90);
        assertThat(sandal.get("anchor").get("x").asInt()).isEqualTo(2);
        assertThat(sandal.get("anchor").get("y").asInt()).isEqualTo(2);
    }

    @Test
    void t3_d3_rotatingOntoALockedCellIs422PlacementOnLockedCellAndChangesNothing() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).withoutItems().gridItem("bongo001", "BONGO_CAT", 4, 4, 0);

        assertRejectedUnchanged(runId, ROTATE, rotate(rows.id("bongo001"), 90), 422, "PLACEMENT_ON_LOCKED_CELL");
    }

    @Test
    void t3_rotatingAStoredItemIs404NotFoundBecauseOnlyPlacedItemsRotate() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).storedItem("sandal01", "HONEYCOMB_SANDAL");

        assertRejectedUnchanged(runId, ROTATE, rotate(rows.id("sandal01"), 90), 404, "NOT_FOUND");
    }

    @Test
    void t3_gdd2_1_storingAPlacedItemMovesItIntoStorage() {
        String runId = createRun("CHAOS");
        String popCat = instanceOf(run(runId), "POP_CAT");

        JsonNode stored = mutateOk(runId, STORE, store(popCat));

        assertThat(codes(stored.get("backpack").get("items"))).containsExactly("HONEYCOMB_SANDAL");
        assertThat(codes(stored.get("backpack").get("storage"))).containsExactly("POP_CAT");
    }

    @Test
    void t3_gdd2_1_storingAThirteenthEntryIs422StorageFullAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).storedItems("fish", "DRIED_FISH", 11).storedBag("belt0001", "BELT_POUCH");
        String popCat = instanceOf(run(runId), "POP_CAT");

        assertRejectedUnchanged(runId, STORE, store(popCat), 422, "STORAGE_FULL");
    }

    @Test
    void t3_storingABagThroughTheItemEndpointIs404NotFoundAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).withoutItems();

        assertRejectedUnchanged(runId, STORE, store(rows(runId).bagId("CHAOS_POTTY_BAG")), 404, "NOT_FOUND");
    }

    private static String rotate(String itemInstanceId, int rotation) {
        return "{\"itemInstanceId\":\"%s\",\"rotation\":%d}".formatted(itemInstanceId, rotation);
    }

    private static String store(String itemInstanceId) {
        return "{\"itemInstanceId\":\"%s\"}".formatted(itemInstanceId);
    }
}
