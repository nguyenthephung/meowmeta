package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.server.RunRows;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.web.RunLock;
import java.net.http.HttpResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
class VictoryChoiceIntegrationTest extends BattleIntegrationTest {
    private static final String VICTORY_CHOICE = "victory-choice";
    private static final String STOP = "{\"choice\":\"STOP\"}";
    private static final String SURVIVAL = "{\"choice\":\"SURVIVAL\"}";
    private static final int LAST_ROUND = 18;
    @Autowired
    private ShopRoller roller;
    @Autowired
    private RedissonClient redisson;
    @Test
    void t3_stm1_everyShopGridCraftingBattleAndSubclassMutationInVictoryChoiceIs422WrongPhase() {
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).victoryChoice(12).subclass("DRIFT_KING").storedItem("fish0001", "DRIED_FISH");
        String fish = rows.id("fish0001");
        assertRejectedUnchanged(runId, "shop/buy", "{\"slotIndex\":0,\"destination\":{\"type\":\"STORAGE\"}}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/sell", "{\"instanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/roll", "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/reserve", "{\"slotIndex\":0,\"reserved\":true}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/place", "{\"itemInstanceId\":\"%s\",\"anchor\":{\"x\":2,\"y\":2},\"rotation\":0}".formatted(fish),
                422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/storage", "{\"itemInstanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, BATTLES, "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "subclass", "{\"subclassCode\":\"PYRO_CAT\"}", 422, "WRONG_PHASE");
    }
    @Test
    void t3_gdd1_1_aVictoryChoiceOutsideVictoryChoiceIs422WrongPhase() {
        String runId = createRun("CHAOS");
        assertRejectedUnchanged(runId, VICTORY_CHOICE, STOP, 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, VICTORY_CHOICE, "{\"choice\":\"CONTINUE\"}", 400, "VALIDATION_FAILED");
    }
    @Test
    void t3_gdd1_1_gdd7_3_stopEndsTheRunInVictoryAndTheSameIdempotencyKeyReturnsTheSameReply() {
        String runId = createRun("CHAOS");
        rows(runId).victoryChoice(12).subclass("DRIFT_KING");
        JsonNode before = run(runId);
        String key = newKey();
        HttpResponse<String> first = post("/api/runs/" + runId + "/" + VICTORY_CHOICE, key, STOP);
        HttpResponse<String> replay = post("/api/runs/" + runId + "/" + VICTORY_CHOICE, key, STOP);
        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        assertThat(replay.body()).isEqualTo(first.body());
        JsonNode after = run(runId);
        assertThat(json(first)).isEqualTo(after);
        assertThat(after.get("status").asString()).isEqualTo("VICTORY");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(12);
        assertThat(after.get("gold").asInt()).isEqualTo(before.get("gold").asInt());
        assertRejectedUnchanged(runId, VICTORY_CHOICE, SURVIVAL, 422, "WRONG_PHASE");
    }
    @Test
    void t3_gdd1_1_gdd1_2_survivalEntersTheNextRoundWithItsIncomeThenShopStartAndItsShop() {
        String runId = createRun("CHAOS");
        long seed = 9_001L;
        rows(runId).victoryChoice(12).subclass("DRIFT_KING").seed(seed).gold(20);
        JsonNode after = mutateOk(runId, VICTORY_CHOICE, SURVIVAL);
        assertThat(after.get("status").asString()).isEqualTo("SURVIVAL");
        assertThat(after.get("phase").asString()).isEqualTo("SHOP");
        assertThat(after.get("round").asInt()).isEqualTo(13);
        assertThat(after.get("trophies").asInt()).isEqualTo(10);
        JsonNode income = after.get("economy").get("lastIncome");
        assertThat(List.of(income.get("base").asInt(), income.get("interest").asInt(), income.get("streak").asInt())).containsExactly(11, 3, 0);
        assertThat(after.get("gold").asInt()).isEqualTo(20 + 11 + 3);
        List<ShopOffer> opening = roller.open(ClassCode.CHAOS, new Round(13), new RunSeed(seed), new Permille(0)).stream().map(slot -> slot.offer().orElseThrow()).toList();
        for (int slot = 0; slot < ShopRoller.SLOT_COUNT; slot++) {
            assertThat(after.get("shop").get("slots").get(slot).get("offer").get("itemCode").asString())
                    .isEqualTo(opening.get(slot).itemCode().value());
        }
    }
    @Test
    void t3_gdd7_3_aVictoryChoiceWhileTheRunLockIsHeldIs409RunLockedAndChangesNothing() {
        String runId = createRun("CHAOS");
        rows(runId).victoryChoice(12).subclass("DRIFT_KING");
        RLock lock = redisson.getLock(RunLock.key(RunId.of(runId)));
        lock.lock();
        try {
            assertRejectedUnchanged(runId, VICTORY_CHOICE, SURVIVAL, 409, "RUN_LOCKED");
        } finally {
            lock.unlock();
        }
    }
    @Test
    void t3_gdd1_1_aSurvivalWinCountsPastTenTrophiesAndOpensTheNextSurvivalRound() {
        int round = 13;
        noGhostsInRound(round);
        ghostFightsIn(round, "CHAOS", RunRows::withoutItems);
        String runId = createRun("CHAOS");
        rows(runId).survival(round, 10).subclass("DRIFT_KING");
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("outcome").asString()).isEqualTo("WIN");
        assertThat(replay.get("runStatus").asString()).isEqualTo("SURVIVAL");
        JsonNode after = run(runId);
        assertThat(after.get("status").asString()).isEqualTo("SURVIVAL");
        assertThat(after.get("phase").asString()).isEqualTo("SHOP");
        assertThat(after.get("round").asInt()).isEqualTo(round + 1);
        assertThat(after.get("trophies").asInt()).isEqualTo(11);
    }
    @Test
    void t3_n2_survivalRound18EndsInVictory() {
        noGhostsInRound(LAST_ROUND);
        ghostFightsIn(LAST_ROUND, "CHAOS", RunRows::withoutItems);
        String runId = createRun("CHAOS");
        rows(runId).survival(LAST_ROUND, 15).subclass("DRIFT_KING");
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("runStatus").asString()).isEqualTo("VICTORY");
        JsonNode after = run(runId);
        assertThat(after.get("status").asString()).isEqualTo("VICTORY");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(LAST_ROUND);
    }
    @Test
    void t3_n2_losingTheLastHeartInSurvivalEndsInVictoryNotGameOver() {
        int round = 12;
        noGhostsInRound(round);
        ghostFightsIn(round, "CHAOS", rows -> { });
        String runId = createRun("CHAOS");
        rows(runId).survival(round, 10).subclass("DRIFT_KING").hearts(1).withoutItems().storedItem("fish0001", "DRIED_FISH");
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("outcome").asString()).isEqualTo("LOSS");
        assertThat(replay.get("heartsRemaining").asInt()).isZero();
        assertThat(replay.get("runStatus").asString()).isEqualTo("VICTORY");
        JsonNode after = run(runId);
        assertThat(after.get("status").asString()).isEqualTo("VICTORY");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(round);
        assertThat(after.get("hearts").asInt()).isZero();
    }
}
