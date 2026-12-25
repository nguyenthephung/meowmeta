package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
class MatchmakingIntegrationTest extends BattleIntegrationTest {
    private static final Map<String, String> CLASS_BAGS = Map.of(
            "CHAOS", "CHAOS_POTTY_BAG", "RICH", "RICH_CASH_SUITCASE", "EMO", "EMO_TEAR_POUCH", "TECH", "TECH_CHARGER_BACKPACK");
    private static final Map<String, List<String>> F01_STARTER_ITEMS = Map.of(
            "CHAOS", List.of("POP_CAT@6,2", "HONEYCOMB_SANDAL@7,2"),
            "RICH", List.of("MOTORBIKE_HELMET@6,2", "BELUGA@2,2"),
            "EMO", List.of("BANANA_CAT@6,2", "MEDICAL_MASK@7,2"),
            "TECH", List.of("FEATHER_DUSTER@6,2", "HUH_CAT@7,2", "DRIED_FISH@7,3"));
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3})
    void t4_gdd1_3_withNoGhostOfTheRoundTheOpponentIsABotOfClassDrawMod4WithTheStarterLayoutAndRoundMaxHp(int classIndex) {
        int round = 3;
        noGhostsInRound(round);
        long seed = seedPicking(round, CLASS_CODES.size(), classIndex);
        String runId = createRun("TECH");
        rows(runId).round(round).seed(seed);
        JsonNode replay = fightOk(runId);
        String botClass = CLASS_CODES.get(classIndex);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("BOT");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo(botClass);
        JsonNode started = battleStarted(replay);
        assertThat(started.get("rightHero").get("classCode").asString()).isEqualTo(botClass);
        assertThat(started.get("rightHero").get("maxHp").asInt()).isEqualTo(maxHp(round));
        assertThat(anchored(started.get("rightGrid").get("bags"), "bagCode"))
                .containsExactlyInAnyOrder("STARTER_BACKPACK@2,2", CLASS_BAGS.get(botClass) + "@6,2");
        assertThat(anchored(started.get("rightGrid").get("items"), "itemCode"))
                .containsExactlyInAnyOrderElementsOf(F01_STARTER_ITEMS.get(botClass));
    }
    @Test
    void t4_gdd1_3_theGhostARunJustStoredIsNeverItsOwnOpponent() {
        int round = 3;
        noGhostsInRound(round);
        String runId = createRun("EMO");
        rows(runId).round(round);
        JsonNode replay = fightOk(runId);
        assertThat(jdbc.sql("SELECT count(*) FROM ghosts WHERE run_id = ?::uuid AND round = ?").params(runId, round)
                .query(Long.class).single()).isEqualTo(1);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("BOT");
    }
    @Test
    void t4_gdd1_3_aGhostOfTheSameRoundFromAnotherRunFightsWithTheGridItSnapshottedWithoutItsStorageBox() {
        int round = 4;
        noGhostsInRound(round);
        JsonNode ghostReplay = ghostFightsIn(round, "EMO", rows -> rows.storedItem("chili001", "BIRD_EYE_CHILI"));
        String runId = createRun("CHAOS");
        rows(runId).round(round);
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo("EMO");
        JsonNode started = battleStarted(replay);
        assertThat(started.get("rightHero").get("classCode").asString()).isEqualTo("EMO");
        assertThat(started.get("rightHero").get("maxHp").asInt()).isEqualTo(maxHp(round));
        assertThat(started.get("rightGrid")).isEqualTo(battleStarted(ghostReplay).get("leftGrid"));
        assertThat(codes(started.get("rightGrid").get("items"))).doesNotContain("BIRD_EYE_CHILI");
    }
    @Test
    void t4_gdd1_3_withSeveralCandidatesTheOpponentIsCandidateDrawModNInStoredOrder() {
        int round = 5;
        noGhostsInRound(round);
        JsonNode first = ghostFightsIn(round, "EMO", rows -> { });
        JsonNode second = ghostFightsIn(round, "TECH", rows -> { });
        assertThat(battleStarted(second).get("rightGrid")).isEqualTo(battleStarted(first).get("leftGrid"));
        String picksSecondOfTwo = createRun("CHAOS");
        rows(picksSecondOfTwo).round(round).seed(seedPicking(round, 2, 1));
        assertThat(battleStarted(fightOk(picksSecondOfTwo)).get("rightGrid")).isEqualTo(battleStarted(second).get("leftGrid"));
        String picksFirstOfThree = createRun("RICH");
        rows(picksFirstOfThree).round(round).seed(seedPicking(round, 3, 0));
        assertThat(battleStarted(fightOk(picksFirstOfThree)).get("rightGrid")).isEqualTo(battleStarted(first).get("leftGrid"));
    }
}
