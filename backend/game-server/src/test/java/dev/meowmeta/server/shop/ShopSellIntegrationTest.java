package dev.meowmeta.server.shop;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class ShopSellIntegrationTest extends GameServerIntegrationTest {
    private static final String SELL = "shop/sell";
    private static final int RICH_ROUND_1_GOLD = 11 + 1;

    @Test
    void t3_gdd2_5_sellingAFiveGoldGridItemRefundsTwoGold() {
        String runId = createRun("RICH");
        String beluga = instanceOf(run(runId), "BELUGA");

        JsonNode sold = mutateOk(runId, SELL, sell(beluga));

        assertThat(sold.get("gold").asInt()).isEqualTo(RICH_ROUND_1_GOLD + 5 * 500 / 1_000);
        assertThat(codes(sold.get("backpack").get("items"))).containsExactly("FOUR_LEAF_CLOVER");
    }

    @Test
    void t3_gdd2_5_sellingThePiggyBankRefundsItsFullFourGold() {
        String runId = createRun("RICH");
        rows(runId).storedItem("piggy001", "PIGGY_BANK");

        JsonNode sold = mutateOk(runId, SELL, sell(rows(runId).id("piggy001")));

        assertThat(sold.get("gold").asInt()).isEqualTo(RICH_ROUND_1_GOLD + 4);
        assertThat(sold.get("backpack").get("storage").isEmpty()).isTrue();
    }

    @Test
    void t3_gdd2_5_sellingAnEmptyBagRefundsTheDefaultHalfOfItsPrice() {
        String runId = createRun("CHAOS");
        rows(runId).gridBag("leather1", "LEATHER_POUCH", 0, 0, 0);

        JsonNode sold = mutateOk(runId, SELL, sell(rows(runId).id("leather1")));

        assertThat(sold.get("gold").asInt()).isEqualTo(11 + 4 * 500 / 1_000);
        assertThat(codes(sold.get("backpack").get("bags"), "bagCode")).doesNotContain("LEATHER_POUCH");
    }

    @Test
    void t3_d3_sellingTheStarterBackpackIs422NotSellableAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).withoutItems();

        assertRejectedUnchanged(runId, SELL, sell(rows(runId).bagId("STARTER_BACKPACK")), 422, "NOT_SELLABLE");
    }

    @Test
    void t3_d3_sellingTheClassBagIs422NotSellableAndChangesNothing() {
        String runId = createRun("EMO");
        rows(runId).withoutItems();

        assertRejectedUnchanged(runId, SELL, sell(rows(runId).bagId("EMO_TEAR_POUCH")), 422, "NOT_SELLABLE");
    }

    @Test
    void t3_gdd1_2_sellingABagThatStillHoldsAnItemIs422BagNotEmptyAndChangesNothing() {
        String runId = createRun("TECH");
        rows(runId).gridBag("leather1", "LEATHER_POUCH", 0, 0, 0).gridItem("dried001", "DRIED_FISH", 1, 1, 0);

        assertRejectedUnchanged(runId, SELL, sell(rows(runId).id("leather1")), 422, "BAG_NOT_EMPTY");
    }

    @Test
    void t3_sellingAnInstanceTheRunDoesNotOwnIs404NotFoundAndChangesNothing() {
        String runId = createRun("TECH");

        assertRejectedUnchanged(runId, SELL, sell("notowned1"), 404, "NOT_FOUND");
    }

    static String sell(String instanceId) {
        return "{\"instanceId\":\"" + instanceId + "\"}";
    }
}
