package dev.meowmeta.server.shop;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.RunLock;
import org.junit.jupiter.api.Test;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class ShopRollIntegrationTest extends GameServerIntegrationTest {
    private static final String ROLL = "shop/roll";

    @Autowired
    private RedissonClient redisson;

    @Test
    void t3_gdd2_5_rollCostsTwoGoldAndKeepsTheReservedSlotOffer() {
        String runId = createRun("CHAOS");
        rows(runId).offer(2, "EL_GATO", true, true);

        JsonNode rolled = mutateOk(runId, ROLL, "");

        assertThat(rolled.get("gold").asInt()).isEqualTo(9);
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
    void gdd1_3_gdd2_5_paidRollKOfTheRoundDrawsFromSubSeedShopRoundK() {
        String first = createRun("TECH");
        String second = createRun("TECH");
        rows(first).seed(20_260_101L).offer(1, "DRIED_FISH", false, true);
        rows(second).seed(20_260_101L).offer(1, "DRIED_FISH", false, true);

        JsonNode firstRoll = mutateOk(first, ROLL, "").get("shop");
        assertThat(mutateOk(second, ROLL, "").get("shop")).isEqualTo(firstRoll);
        JsonNode secondRoll = mutateOk(first, ROLL, "").get("shop");
        assertThat(mutateOk(second, ROLL, "").get("shop")).isEqualTo(secondRoll);

        assertThat(secondRoll).isNotEqualTo(firstRoll);
        assertThat(jdbc.sql("SELECT paid_rolls FROM runs WHERE run_id = ?::uuid").param(first).query(Integer.class).single())
                .isEqualTo(2);
    }

    @Test
    void t3_gdd7_3_rollReplayedWithTheSameIdempotencyKeyChargesOnce() {
        String runId = createRun("CHAOS");
        String key = newKey();

        String once = post("/api/runs/" + runId + "/" + ROLL, key, "").body();
        String replay = post("/api/runs/" + runId + "/" + ROLL, key, "").body();

        assertThat(replay).isEqualTo(once);
        assertThat(run(runId).get("gold").asInt()).isEqualTo(9);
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
