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
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
class SubclassPickIntegrationTest extends BattleIntegrationTest {
    private static final String SUBCLASS = "subclass";
    private static final List<String> EMO_OFFER = List.of("ABYSSAL_CRY", "NIGHT_OWL", "FATIGUE_MONARCH");
    private static final int PICK_ROUND = 5;
    @Autowired
    private ShopRoller roller;
    @Autowired
    private RedissonClient redisson;
    @Test
    void t3_gdd1_2_stm1_fightingRound4EntersRound5InSubclassSelectWithIncomeButTheShopStillClosed() {
        String runId = createRun("EMO");
        rows(runId).round(PICK_ROUND - 1);
        JsonNode before = run(runId);
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("runStatus").asString()).isEqualTo("IN_PROGRESS");
        JsonNode after = run(runId);
        assertThat(after.get("round").asInt()).isEqualTo(PICK_ROUND);
        assertThat(after.get("phase").asString()).isEqualTo("SUBCLASS_SELECT");
        assertThat(after.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(strings(after.get("subclassOffer"))).containsExactlyElementsOf(EMO_OFFER);
        assertThat(after.has("subclassCode")).isFalse();
        JsonNode income = after.get("economy").get("lastIncome");
        assertThat(income.get("base").asInt()).isEqualTo(11);
        int credited = income.get("base").asInt() + income.get("interest").asInt() + income.get("streak").asInt();
        assertThat(after.get("gold").asInt()).isEqualTo(before.get("gold").asInt() + credited);
        assertThat(after.get("shop")).isEqualTo(before.get("shop"));
    }
    @Test
    void t3_gdd1_2_stm1_theSubclassPickOpensOnceSoRound5IntoRound6GoesStraightToTheShop() {
        String runId = createRun("EMO");
        rows(runId).round(PICK_ROUND - 1);
        fightOk(runId);
        mutateOk(runId, SUBCLASS, pick("NIGHT_OWL"));
        fightOk(runId);
        JsonNode round6 = run(runId);
        assertThat(round6.get("round").asInt()).isEqualTo(PICK_ROUND + 1);
        assertThat(round6.get("phase").asString()).isEqualTo("SHOP");
        assertThat(round6.get("subclassCode").asString()).isEqualTo("NIGHT_OWL");
        assertThat(round6.has("subclassOffer")).isFalse();
    }
    @Test
    void t3_gdd1_2_stm1_everyShopGridCraftingBattleAndVictoryMutationInSubclassSelectIs422WrongPhase() {
        String runId = createRun("EMO");
        RunRows rows = rows(runId).subclassSelect(PICK_ROUND).storedItem("fish0001", "DRIED_FISH");
        String fish = rows.id("fish0001");
        String bag = rows.bagId("STARTER_BACKPACK");
        assertRejectedUnchanged(runId, "shop/buy", "{\"slotIndex\":0,\"destination\":{\"type\":\"STORAGE\"}}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/sell", "{\"instanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/roll", "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/reserve", "{\"slotIndex\":0,\"reserved\":true}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/place", "{\"itemInstanceId\":\"%s\",\"anchor\":{\"x\":2,\"y\":2},\"rotation\":0}".formatted(fish),
                422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/storage", "{\"itemInstanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/bags/place",
                "{\"bagInstanceId\":\"%s\",\"anchor\":{\"x\":0,\"y\":0},\"rotation\":0}".formatted(bag), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "crafting/locks",
                "{\"primaryInstanceId\":\"%s\",\"secondaryInstanceId\":\"%s\",\"locked\":true}".formatted(fish, bag), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, BATTLES, "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "victory-choice", "{\"choice\":\"STOP\"}", 422, "WRONG_PHASE");
        assertThat(countFor("battles", runId)).isZero();
    }
    @Test
    void t3_gdd1_2_aSubclassOutsideTheOfferIs422SubclassNotOfferedAndChangesNothing() {
        String runId = createRun("EMO");
        rows(runId).subclassSelect(PICK_ROUND);
        assertRejectedUnchanged(runId, SUBCLASS, pick("PYRO_CAT"), 422, "SUBCLASS_NOT_OFFERED");
        assertRejectedUnchanged(runId, SUBCLASS, pick("NOT_A_SUBCLASS"), 422, "SUBCLASS_NOT_OFFERED");
        assertRejectedUnchanged(runId, SUBCLASS, pick("night_owl"), 400, "VALIDATION_FAILED");
        assertRejectedUnchanged(runId, SUBCLASS, "{}", 400, "VALIDATION_FAILED");
    }
    @Test
    void t3_gdd1_2_aSubclassPickOutsideSubclassSelectIs422WrongPhase() {
        String runId = createRun("EMO");
        assertRejectedUnchanged(runId, SUBCLASS, pick("NIGHT_OWL"), 422, "WRONG_PHASE");
    }
    @Test
    void t3_gdd1_2_gdd2_1_pickingASubclassPlacesItsRelicThenRunsShopStartAndOpensTheRound5Shop() {
        String runId = createRun("EMO");
        long seed = 4_242L;
        rows(runId).subclassSelect(PICK_ROUND).seed(seed);
        JsonNode before = run(runId);
        JsonNode after = mutateOk(runId, SUBCLASS, pick("NIGHT_OWL"));
        assertThat(after.get("subclassCode").asString()).isEqualTo("NIGHT_OWL");
        assertThat(after.has("subclassOffer")).isFalse();
        assertThat(after.get("phase").asString()).isEqualTo("SHOP");
        assertThat(after.get("round").asInt()).isEqualTo(PICK_ROUND);
        assertThat(after.get("gold").asInt()).isEqualTo(before.get("gold").asInt());
        assertThat(after.get("economy")).isEqualTo(before.get("economy"));
        assertRelicAt(after, "NIGHT_OWL", 7, 3);
        List<ShopOffer> opening = roller.open(ClassCode.EMO, new Round(PICK_ROUND), new RunSeed(seed), new Permille(0)).stream().map(slot -> slot.offer().orElseThrow()).toList();
        JsonNode slots = after.get("shop").get("slots");
        for (int slot = 0; slot < ShopRoller.SLOT_COUNT; slot++) {
            assertThat(slots.get(slot).get("offer").get("itemCode").asString()).isEqualTo(opening.get(slot).itemCode().value());
            assertThat(slots.get(slot).get("offer").get("onSale").asBoolean()).isEqualTo(opening.get(slot).onSale());
        }
    }
    @Test
    void t3_gdd7_3_aSubclassPickRepeatedWithTheSameIdempotencyKeyReturnsTheSameReplyAndPlacesOneRelic() {
        String runId = createRun("EMO");
        rows(runId).subclassSelect(PICK_ROUND);
        String key = newKey();
        HttpResponse<String> first = post("/api/runs/" + runId + "/" + SUBCLASS, key, pick("ABYSSAL_CRY"));
        HttpResponse<String> replay = post("/api/runs/" + runId + "/" + SUBCLASS, key, pick("ABYSSAL_CRY"));
        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        assertThat(replay.statusCode()).isEqualTo(200);
        assertThat(replay.body()).isEqualTo(first.body());
        assertThat(codes(run(runId).get("backpack").get("items"))).containsOnlyOnce("ABYSSAL_CRY");
        assertRejectedUnchanged(runId, SUBCLASS, pick("ABYSSAL_CRY"), 422, "WRONG_PHASE");
    }
    @Test
    void t3_gdd7_3_aSubclassPickWhileTheRunLockIsHeldIs409RunLockedAndChangesNothing() {
        String runId = createRun("EMO");
        rows(runId).subclassSelect(PICK_ROUND);
        RLock lock = redisson.getLock(RunLock.key(RunId.of(runId)));
        lock.lock();
        try {
            assertRejectedUnchanged(runId, SUBCLASS, pick("NIGHT_OWL"), 409, "RUN_LOCKED");
        } finally {
            lock.unlock();
        }
    }
    @Test
    void t3_gdd2_1_aRelicGoesOnTheSmallestYXCellOfAnEmptyClassBag() {
        String runId = createRun("EMO");
        rows(runId).subclassSelect(PICK_ROUND).withoutItems();
        assertRelicAt(mutateOk(runId, SUBCLASS, pick("FATIGUE_MONARCH")), "FATIGUE_MONARCH", 6, 2);
    }
    @Test
    void t3_gdd2_1_aRelicGoesIntoStarterBackpackWhenTheClassBagIsFull() {
        String runId = createRun("EMO");
        rows(runId).subclassSelect(PICK_ROUND).gridItem("mask0001", "MEDICAL_MASK", 7, 3, 0)
                .gridItem("mask0002", "MEDICAL_MASK", 2, 2, 0);
        assertRelicAt(mutateOk(runId, SUBCLASS, pick("NIGHT_OWL")), "NIGHT_OWL", 3, 2);
    }
    @Test
    void t3_gdd2_1_aRelicGoesIntoTheStorageBoxWhenBothStartingBagsAreFull() {
        String runId = createRun("EMO");
        fullStartingBags(rows(runId).subclassSelect(PICK_ROUND)).storedItems("fish", "DRIED_FISH", 11);
        JsonNode after = mutateOk(runId, SUBCLASS, pick("NIGHT_OWL"));
        assertThat(codes(after.get("backpack").get("items"))).doesNotContain("NIGHT_OWL");
        List<String> stored = codes(after.get("backpack").get("storage"));
        assertThat(stored).hasSize(12).containsOnlyOnce("NIGHT_OWL");
    }
    @Test
    void t3_gdd2_1_withNoFreeCellAndAFullStorageBoxThePickSucceedsWithoutARelicAndNothingIsEvicted() {
        String runId = createRun("EMO");
        fullStartingBags(rows(runId).subclassSelect(PICK_ROUND)).storedItems("fish", "DRIED_FISH", 12);
        JsonNode before = run(runId);
        JsonNode after = mutateOk(runId, SUBCLASS, pick("NIGHT_OWL"));
        assertThat(after.get("subclassCode").asString()).isEqualTo("NIGHT_OWL");
        assertThat(after.get("phase").asString()).isEqualTo("SHOP");
        assertThat(after.get("backpack").get("items")).isEqualTo(before.get("backpack").get("items"));
        assertThat(after.get("backpack").get("storage")).isEqualTo(before.get("backpack").get("storage"));
        assertThat(after.get("backpack").get("storage")).hasSize(12);
    }
    private static RunRows fullStartingBags(RunRows rows) {
        rows.gridItem("mask0099", "MEDICAL_MASK", 7, 3, 0);
        for (int y = 2; y <= 4; y++) {
            for (int x = 2; x <= 5; x++) {
                rows.gridItem("mask%d%d00".formatted(x, y), "MEDICAL_MASK", x, y, 0);
            }
        }
        return rows;
    }
    private static List<String> strings(JsonNode array) {
        List<String> values = new ArrayList<>();
        array.forEach(value -> values.add(value.asString()));
        return values;
    }
    private static String pick(String subclassCode) {
        return "{\"subclassCode\":\"" + subclassCode + "\"}";
    }
    private static void assertRelicAt(JsonNode state, String relic, int x, int y) {
        List<JsonNode> relics = new ArrayList<>();
        state.get("backpack").get("items").forEach(item -> {
            if (item.get("itemCode").asString().equals(relic)) {
                relics.add(item);
            }
        });
        assertThat(relics).hasSize(1);
        JsonNode placed = relics.getFirst();
        assertThat(List.of(placed.get("anchor").get("x").asInt(), placed.get("anchor").get("y").asInt(), placed.get("rotation").asInt()))
                .containsExactly(x, y, 0);
    }
}
