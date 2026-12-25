package dev.meowmeta.server.grid;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class BagPlaceIntegrationTest extends GameServerIntegrationTest {
    private static final String PLACE_BAG = "grid/bags/place";

    @Test
    void t3_f03_d3_anEmptyStarterBackpackMovesAndRotatesInBagMode() {
        String runId = createRun("CHAOS");
        String starter = rows(runId).withoutItems().bagId("STARTER_BACKPACK");

        JsonNode moved = mutateOk(runId, PLACE_BAG, placeBag(starter, 0, 3, 90));

        JsonNode bag = placement(moved, "bags", "bagInstanceId", starter);
        assertThat(bag.get("anchor").get("x").asInt()).isZero();
        assertThat(bag.get("anchor").get("y").asInt()).isEqualTo(3);
        assertThat(bag.get("rotation").asInt()).isEqualTo(90);
    }

    @Test
    void t3_d3_movingABagThatStillHoldsAnItemIs422BagNotEmptyAndChangesNothing() {
        String runId = createRun("CHAOS");
        String classBag = rows(runId).bagId("CHAOS_POTTY_BAG");

        assertRejectedUnchanged(runId, PLACE_BAG, placeBag(classBag, 0, 0, 0), 422, "BAG_NOT_EMPTY");
    }

    @Test
    void t3_d3_aStoredBagIsPlacedIntoTheGrid() {
        String runId = createRun("EMO");
        RunRows rows = rows(runId).storedBag("leather1", "LEATHER_POUCH");

        JsonNode placed = mutateOk(runId, PLACE_BAG, placeBag(rows.id("leather1"), 0, 0, 0));

        assertThat(placed.get("backpack").get("storage").isEmpty()).isTrue();
        assertThat(codes(placed.get("backpack").get("bags"), "bagCode")).contains("LEATHER_POUCH");
    }

    @Test
    void t3_d3_movingABagOffTheGridIs422PlacementOutOfBoundsAndChangesNothing() {
        String runId = createRun("CHAOS");
        String starter = rows(runId).withoutItems().bagId("STARTER_BACKPACK");

        assertRejectedUnchanged(runId, PLACE_BAG, placeBag(starter, 6, 0, 0), 422, "PLACEMENT_OUT_OF_BOUNDS");
    }

    @Test
    void t3_gdd2_1_movingABagOntoAnotherBagIs422PlacementOverlapsBagAndChangesNothing() {
        String runId = createRun("CHAOS");
        String classBag = rows(runId).withoutItems().bagId("CHAOS_POTTY_BAG");

        assertRejectedUnchanged(runId, PLACE_BAG, placeBag(classBag, 5, 3, 0), 422, "PLACEMENT_OVERLAPS_BAG");
    }

    @Test
    void t3_anItemIdOnTheBagEndpointIs404NotFoundAndChangesNothing() {
        String runId = createRun("CHAOS");

        assertRejectedUnchanged(runId, PLACE_BAG, placeBag(instanceOf(run(runId), "POP_CAT"), 0, 0, 0), 404, "NOT_FOUND");
    }

    private static String placeBag(String bagInstanceId, int x, int y, int rotation) {
        return "{\"bagInstanceId\":\"%s\",\"anchor\":{\"x\":%d,\"y\":%d},\"rotation\":%d}".formatted(bagInstanceId, x, y, rotation);
    }
}
