package dev.meowmeta.server.shop;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.RunLock;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class ShopRollIntegrationTest extends GameServerIntegrationTest {
    private static final String ROLL = "shop/roll";

    @Autowired
    private RedissonClient redisson;
    @Autowired
    private ShopRoller roller;

    @Test
    void t3_gdd2_5_rollCostsTwoGoldAndKeepsTheReservedSlotOffer() {
        String runId = createRun("CHAOS");
        rows(runId).offer(2, "EL_GATO", true, true);

        JsonNode rolled = mutateOk(runId, ROLL, "");

        assertThat(rolled.get("gold").asInt()).isEqualTo(5);
        JsonNode slots = rolled.get("shop").get("slots");
        assertThat(slots.get(2).get("reserved").asBoolean()).isTrue();
        assertThat(slots.get(2).get("offer").get("itemCode").asString()).isEqualTo("EL_GATO");
        assertThat(slots.get(2).get("offer").get("price").asInt()).isEqualTo(4);
        for (int index : new int[] {0, 1, 3, 4}) {
            assertThat(slots.get(index).get("reserved").asBoolean()).isFalse();
            assertThat(slots.get(index).hasNonNull("offer")).isTrue();
        }
    }

    @Test
    void t3_gdd2_5_aBoughtSlotStaysEmptyUntilTheNextRollRefillsIt() {
        String runId = createRun("RICH");
        rows(runId).emptySlot(0);

        JsonNode rolled = mutateOk(runId, ROLL, "");

        assertThat(rolled.get("shop").get("slots").get(0).hasNonNull("offer")).isTrue();
    }

    @Test
    void t3_gdd2_5_rollWithLessThanTwoGoldIs422NotEnoughGoldAndChangesNothing() {
        String runId = createRun("EMO");
        rows(runId).gold(1);

        assertRejectedUnchanged(runId, ROLL, "", 422, "NOT_ENOUGH_GOLD");
    }

    @Test
    void gdd1_3_gdd2_5_rollKOfTheRoundDrawsFromSubSeedShopRoundK() {
        String first = createRun("TECH");
        String second = createRun("TECH");
        rows(first).seed(20_260_101L).offer(1, "DRIED_FISH", false, true);
        rows(second).seed(20_260_101L).offer(1, "DRIED_FISH", false, true);

        JsonNode firstRoll = mutateOk(first, ROLL, "").get("shop");
        assertThat(mutateOk(second, ROLL, "").get("shop")).isEqualTo(firstRoll);
        JsonNode secondRoll = mutateOk(first, ROLL, "").get("shop");
        assertThat(mutateOk(second, ROLL, "").get("shop")).isEqualTo(secondRoll);

        assertThat(secondRoll).isNotEqualTo(firstRoll);
        assertThat(jdbc.sql("SELECT shop_rolls FROM runs WHERE run_id = ?::uuid").param(first).query(Integer.class).single())
                .isEqualTo(2);
    }
    @Test
    void t0b_gdd1_2_gdd2_5_aFreeRollCostsNothingAndTheNextCostsTwoGoldBothDrawingSubSeedShopRoundK() {
        long seed = 20_260_105L;
        String runId = createRun("TECH");
        rows(runId).seed(seed).gold(0).freeRolls(1);
        assertThat(run(runId).get("shop").get("freeRolls").asInt()).isEqualTo(1);
        JsonNode free = mutateOk(runId, ROLL, "");
        assertThat(free.get("gold").asInt()).isZero();
        assertThat(free.get("shop").get("freeRolls").asInt()).isZero();
        assertThat(free.get("shop").get("rollCost").asInt()).isEqualTo(2);
        assertOffers(free, seed, 1);
        assertRejectedUnchanged(runId, ROLL, "", 422, "NOT_ENOUGH_GOLD");
        rows(runId).gold(2);
        JsonNode paid = mutateOk(runId, ROLL, "");
        assertThat(paid.get("gold").asInt()).isZero();
        assertThat(paid.get("shop").get("freeRolls").asInt()).isZero();
        assertOffers(paid, seed, 2);
    }
    private void assertOffers(JsonNode state, long seed, int k) {
        List<ShopSlot> everySlot = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
        List<ShopSlot> expected = roller.roll(ClassCode.TECH, Round.FIRST, new RunSeed(seed), k, everySlot, new Permille(0));
        JsonNode slots = state.get("shop").get("slots");
        for (int index = 0; index < ShopRoller.SLOT_COUNT; index++) {
            ShopOffer want = expected.get(index).offer().orElseThrow();
            assertThat(slots.get(index).get("offer").get("itemCode").asString()).as("roll " + k + " slot " + index)
                    .isEqualTo(want.itemCode().value());
            assertThat(slots.get(index).get("offer").get("onSale").asBoolean()).isEqualTo(want.onSale());
        }
    }

    @ParameterizedTest
    @CsvSource({"true, 100", "false, 0"})
    void gdd2_5_shopRoll_onlyACloverInTheGridRaisesTheOnSaleThresholdOfAPaidRoll(boolean inGrid, int bonusPermille) {
        String runId = createRun("RICH");
        long seed = 4_242L;
        RunRows rows = rows(runId).seed(seed).withoutItems();
        if (inGrid) {
            rows.gridItem("clover01", "FOUR_LEAF_CLOVER", 2, 2, 0);
        } else {
            rows.storedItem("clover01", "FOUR_LEAF_CLOVER");
        }
        JsonNode slots = mutateOk(runId, ROLL, "").get("shop").get("slots");
        List<ShopSlot> everySlot = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
        List<ShopSlot> expected = roller.roll(ClassCode.RICH, Round.FIRST, new RunSeed(seed), 1, everySlot, new Permille(bonusPermille));
        for (int index = 0; index < ShopRoller.SLOT_COUNT; index++) {
            ShopOffer want = expected.get(index).offer().orElseThrow();
            JsonNode offer = slots.get(index).get("offer");
            assertThat(offer.get("itemCode").asString()).isEqualTo(want.itemCode().value());
            assertThat(offer.get("onSale").asBoolean()).isEqualTo(want.onSale());
            assertThat(offer.get("price").asInt()).isEqualTo(want.price());
        }
    }
    @Test
    void t3_gdd7_3_rollReplayedWithTheSameIdempotencyKeyChargesOnce() {
        String runId = createRun("CHAOS");
        String key = newKey();

        String once = post("/api/runs/" + runId + "/" + ROLL, key, "").body();
        String replay = post("/api/runs/" + runId + "/" + ROLL, key, "").body();

        assertThat(replay).isEqualTo(once);
        assertThat(run(runId).get("gold").asInt()).isEqualTo(5);
    }

    @Test
    void t3_gdd7_3_rollWhileTheRunLockIsHeldIs409RunLockedAndChangesNothing() {
        String runId = createRun("CHAOS");
        RLock lock = redisson.getLock(RunLock.key(RunId.of(runId)));
        lock.lock();
        try {
            assertRejectedUnchanged(runId, ROLL, "", 409, "RUN_LOCKED");
        } finally {
            lock.unlock();
        }
    }
}
