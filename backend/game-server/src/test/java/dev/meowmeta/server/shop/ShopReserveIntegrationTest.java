package dev.meowmeta.server.shop;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ShopReserveIntegrationTest extends GameServerIntegrationTest {
    private static final String RESERVE = "shop/reserve";

    @Test
    void t3_gdd1_2_reservingASlotIsFreeAndKeepsItsOffer() {
        String runId = createRun("CHAOS");
        JsonNode before = run(runId).get("shop").get("slots").get(1).get("offer");

        JsonNode reserved = mutateOk(runId, RESERVE, reserve(1, true));

        assertThat(reserved.get("gold").asInt()).isEqualTo(11);
        assertThat(reserved.get("shop").get("slots").get(1).get("reserved").asBoolean()).isTrue();
        assertThat(reserved.get("shop").get("slots").get(1).get("offer")).isEqualTo(before);
    }

    @Test
    void t3_gdd2_5_unreservingASlotClearsTheReservation() {
        String runId = createRun("RICH");
        rows(runId).offer(3, "DRIED_FISH", false, true);

        JsonNode unreserved = mutateOk(runId, RESERVE, reserve(3, false));

        assertThat(unreserved.get("shop").get("slots").get(3).get("reserved").asBoolean()).isFalse();
        assertThat(unreserved.get("shop").get("slots").get(3).get("offer").get("itemCode").asString()).isEqualTo("DRIED_FISH");
    }

    @Test
    void t3_gdd2_5_reservingAnEmptySlotIs422ShopSlotEmptyAndChangesNothing() {
        String runId = createRun("EMO");
        rows(runId).emptySlot(0);

        assertRejectedUnchanged(runId, RESERVE, reserve(0, true), 422, "SHOP_SLOT_EMPTY");
    }

    @Test
    void t3_aSlotIndexOutsideZeroToFourIs400ValidationFailedAndChangesNothing() {
        String runId = createRun("EMO");

        assertRejectedUnchanged(runId, RESERVE, reserve(5, true), 400, "VALIDATION_FAILED");
    }

    private static String reserve(int slotIndex, boolean reserved) {
        return "{\"slotIndex\":%d,\"reserved\":%s}".formatted(slotIndex, reserved);
    }
}
