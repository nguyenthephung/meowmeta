package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import java.net.http.HttpResponse;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
class CreateRunIntegrationTest extends GameServerIntegrationTest {
    @Autowired
    private GameCatalog catalog;
    static Stream<Arguments> f01StarterAnchors() {
        return Stream.of(
                Arguments.of("CHAOS", "CHAOS_POTTY_BAG", 7, anchors("POP_CAT", 6, 2, "HONEYCOMB_SANDAL", 7, 2)),
                Arguments.of("RICH", "RICH_CASH_SUITCASE", 8, anchors("BELUGA", 6, 2, "FOUR_LEAF_CLOVER", 7, 2)),
                Arguments.of("EMO", "EMO_TEAR_POUCH", 7, anchors("BANANA_CAT", 6, 2, "MEDICAL_MASK", 7, 2)),
                Arguments.of("TECH", "TECH_CHARGER_BACKPACK", 7,
                        anchors("FEATHER_DUSTER", 6, 2, "HUH_CAT", 7, 2, "DRIED_FISH", 7, 3)));
    }
    @ParameterizedTest
    @MethodSource("f01StarterAnchors")
    void t2_f01_gdd2_1_createRunReturns201InRound1WithFiveHeartsRoundGoldPlusShopStartFiveShopSlotsAndTheStarterLayout(
            String classCode, String classBag, int gold, Map<String, List<Integer>> expectedAnchors) {
        HttpResponse<String> created = post("/api/runs", newKey(), createRunBody(classCode));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        assertThat(created.headers().firstValue("Content-Type")).hasValueSatisfying(
                contentType -> assertThat(contentType).startsWith("application/json"));
        JsonNode run = json(created);
        assertThat(UUID.fromString(run.get("runId").asString())).isNotNull();
        assertThat(run.get("classCode").asString()).isEqualTo(classCode);
        assertThat(run.get("round").asInt()).isEqualTo(1);
        assertThat(run.get("hearts").asInt()).isEqualTo(5);
        assertThat(run.get("trophies").asInt()).isEqualTo(0);
        assertThat(run.get("gold").asInt()).isEqualTo(gold);
        assertThat(run.get("economy").toString()).isEqualTo("{\"winStreak\":0,\"lossStreak\":0,\"lastIncome\":{\"base\":7,\"interest\":0,\"streak\":0}}");
        assertThat(run.get("shop").get("freeRolls").asInt()).isZero();
        assertThat(run.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(run.get("phase").asString()).isEqualTo("SHOP");
        JsonNode backpack = run.get("backpack");
        assertThat(placements(backpack.get("bags"), "bagCode"))
                .isEqualTo(Map.of("STARTER_BACKPACK", List.of(2, 2), classBag, List.of(6, 2)));
        assertThat(placements(backpack.get("items"), "itemCode")).isEqualTo(expectedAnchors);
        assertThat(backpack.get("storage").isEmpty()).isTrue();
        assertThat(backpack.get("recipeLinks").isEmpty()).isTrue();
        assertThat(instanceIds(backpack)).allMatch(id -> id.matches("[a-z0-9]{8,32}")).doesNotHaveDuplicates();
        JsonNode slots = run.get("shop").get("slots");
        assertThat(slots.size()).isEqualTo(5);
        for (int index = 0; index < 5; index++) {
            JsonNode slot = slots.get(index);
            assertThat(slot.get("slotIndex").asInt()).isEqualTo(index);
            assertThat(slot.get("reserved").asBoolean()).isFalse();
            assertThat(slot.get("offer").propertyNames()).containsExactly("itemCode", "rarity", "price", "onSale");
        }
        assertThat(run.get("shop").get("rollCost").asInt()).isEqualTo(2);
        assertThat(run.get("buildStats").propertyNames())
                .containsExactly("dpsMilli", "staminaUseMilliPerSec", "staminaRegenMilliPerSec");
        HttpResponse<String> read = get("/api/runs/" + run.get("runId").asString());
        assertThat(read.statusCode()).isEqualTo(200);
        assertThat(read.body()).isEqualTo(created.body());
    }
    @Test
    void q2_gdd3_2_aNewRichRunStartsWithADamageDealingBelugaAndACloverInItsCashSuitcase() {
        JsonNode items = json(get("/api/runs/" + createRun("RICH"))).get("backpack").get("items");
        assertThat(placements(items, "itemCode")).isEqualTo(Map.of("BELUGA", List.of(6, 2), "FOUR_LEAF_CLOVER", List.of(7, 2)));
        assertThat(catalog.item(new ItemCode("BELUGA")).orElseThrow().effects())
                .flatExtracting(Effect::actions)
                .hasAtLeastOneElementOfType(Action.Damage.class);
    }
    @Test
    void q2_gdd2_5_gdd5_1_theCashSuitcaseHoldingBothRichStartersPaysOneGoldAtShopStartOfRoundOne() {
        assertThat(json(get("/api/runs/" + createRun("RICH"))).get("gold").asInt()).isEqualTo(7 + 1);
    }
    @Test
    void gdd7_1_chaosStarterBuildStatsComeFromTheEngine() {
        JsonNode stats = json(get("/api/runs/" + createRun("CHAOS"))).get("buildStats");
        int popCatInPottyBag = 4_000 * 110 * 10 / 2_000;
        int sandalInPottyBag = 5_000 * 110 * 10 / 1_900;
        assertThat(stats.get("dpsMilli").asInt()).isEqualTo(popCatInPottyBag + sandalInPottyBag);
        assertThat(stats.get("staminaUseMilliPerSec").asInt()).isEqualTo(800 * 110 * 10 / 2_000 + 900 * 110 * 10 / 1_900);
        assertThat(stats.get("staminaRegenMilliPerSec").asInt()).isEqualTo(1_000);
    }
    @ParameterizedTest
    @CsvSource({"TECH, 0", "RICH, 100"})
    void t2_gdd2_5_round1ShopIsTheOpeningRollOfTheStoredRunSeedWithTheStarterGridOnSaleBonus(String classCode, int onSaleBonus) {
        ShopRoller roller = new ShopRoller(catalog);
        ClassCode code = ClassCode.valueOf(classCode);
        int runsWhereTheBonusChangedASlot = 0;
        for (int run = 0; run < 20; run++) {
            String runId = createRun(classCode);
            long seed = jdbc.sql("SELECT run_seed FROM runs WHERE run_id = ?").param(UUID.fromString(runId)).query(Long.class).single();
            List<ShopOffer> expected = roller.open(code, Round.FIRST, new RunSeed(seed), new Permille(onSaleBonus)).stream().map(slot -> slot.offer().orElseThrow()).toList();
            if (!expected.equals(roller.open(code, Round.FIRST, new RunSeed(seed), new Permille(0)).stream().map(slot -> slot.offer().orElseThrow()).toList())) {
                runsWhereTheBonusChangedASlot++;
            }
            JsonNode slots = json(get("/api/runs/" + runId)).get("shop").get("slots");
            for (int index = 0; index < expected.size(); index++) {
                JsonNode offer = slots.get(index).get("offer");
                ShopOffer want = expected.get(index);
                assertThat(offer.get("itemCode").asString()).isEqualTo(want.itemCode().value());
                assertThat(offer.get("rarity").asString()).isEqualTo(want.rarity().name());
                assertThat(offer.get("price").asInt()).isEqualTo(want.price());
                assertThat(offer.get("onSale").asBoolean()).isEqualTo(want.onSale());
            }
        }
        assertThat(runsWhereTheBonusChangedASlot > 0).as("some run shows the bonus").isEqualTo(onSaleBonus > 0);
    }
    private static Map<String, List<Integer>> anchors(Object... codeAndAnchor) {
        Map<String, List<Integer>> anchors = new LinkedHashMap<>();
        for (int i = 0; i < codeAndAnchor.length; i += 3) {
            anchors.put((String) codeAndAnchor[i], List.of((Integer) codeAndAnchor[i + 1], (Integer) codeAndAnchor[i + 2]));
        }
        return anchors;
    }
    private static Map<String, List<Integer>> placements(JsonNode placements, String codeField) {
        Map<String, List<Integer>> anchors = new LinkedHashMap<>();
        for (JsonNode placement : placements) {
            assertThat(placement.get("rotation").asInt()).isZero();
            JsonNode anchor = placement.get("anchor");
            anchors.put(placement.get(codeField).asString(), List.of(anchor.get("x").asInt(), anchor.get("y").asInt()));
        }
        return anchors;
    }
    private static Set<String> instanceIds(JsonNode backpack) {
        Set<String> ids = new HashSet<>();
        backpack.get("bags").forEach(bag -> ids.add(bag.get("bagInstanceId").asString()));
        backpack.get("items").forEach(item -> ids.add(item.get("itemInstanceId").asString()));
        assertThat(ids).hasSize(backpack.get("bags").size() + backpack.get("items").size());
        return ids;
    }
}
