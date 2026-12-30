package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.RunRows;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
class BattleResultIntegrationTest extends BattleIntegrationTest {
    private static final List<String> BATTLE_REPLAY_FIELDS = List.of(
            "battleId", "runId", "round", "seed", "opponent", "events", "summary", "crafted",
            "outcome", "trophyDelta", "heartsRemaining", "runStatus");
    private static final int LAST_ROUND = 18;
    @ParameterizedTest
    @ValueSource(strings = {"CHAOS", "RICH", "EMO", "TECH"})
    void t4_gdd6_2_eventsRunFromBattleStartedToBattleEndedAndTheResultFollowsTheWinner(String classCode) {
        String runId = createRun(classCode);
        JsonNode replay = fightOk(runId);
        battleStarted(replay);
        JsonNode ended = battleEnded(replay);
        String outcome = switch (ended.get("winner").asString()) {
            case "LEFT" -> "WIN";
            case "RIGHT" -> "LOSS";
            default -> "DRAW";
        };
        assertThat(replay.get("outcome").asString()).isEqualTo(outcome);
        assertThat(replay.get("trophyDelta").asInt()).isEqualTo(outcome.equals("WIN") ? 1 : 0);
        assertThat(replay.get("heartsRemaining").asInt()).isEqualTo(outcome.equals("LOSS") ? 4 : 5);
        assertThat(replay.get("runStatus").asString()).isEqualTo("IN_PROGRESS");
        assertThat(replay.get("summary")).isEqualTo(ended.get("combatStatsSummary"));
        JsonNode after = run(runId);
        assertThat(after.get("trophies").asInt()).isEqualTo(replay.get("trophyDelta").asInt());
        assertThat(after.get("hearts").asInt()).isEqualTo(replay.get("heartsRemaining").asInt());
        assertThat(after.get("status").asString()).isEqualTo(replay.get("runStatus").asString());
    }
    @Test
    void apiContract_battleReplayHasExactlyTheContractFields() {
        JsonNode replay = fightOk(createRun("CHAOS"));
        List<String> fields = new ArrayList<>(replay.propertyNames());
        assertThat(fields).containsExactlyInAnyOrderElementsOf(BATTLE_REPLAY_FIELDS);
        assertThat(new ArrayList<>(replay.get("opponent").propertyNames())).containsExactlyInAnyOrder("kind", "classCode");
        assertThat(UUID.fromString(replay.get("battleId").asString())).isNotNull();
    }
    @Test
    void t4_gdd1_3_battleSeedIsSubSeedBattleRoundZeroAndTheReplayNamesItsRunAndRound() {
        String runId = createRun("RICH");
        long runSeed = -7_000_000_000_123L;
        int round = 2;
        rows(runId).seed(runSeed).round(round);
        JsonNode replay = fightOk(runId);
        String battleSeed = Long.toString(subSeedFromGddFormula(runSeed, BATTLE_DOMAIN, round, 0));
        assertThat(replay.get("seed").asString()).isEqualTo(battleSeed);
        assertThat(battleStarted(replay).get("seed").asString()).isEqualTo(battleSeed);
        assertThat(replay.get("runId").asString()).isEqualTo(runId);
        assertThat(replay.get("round").asInt()).isEqualTo(round);
    }
    @Test
    void t3_gdd1_1_stm1_tenTrophiesBeforeRound18OpenTheVictoryChoiceWithoutAdvancingTheRound() {
        int round = 6;
        noGhostsInRound(round);
        ghostFightsIn(round, "CHAOS", RunRows::withoutItems);
        String runId = createRun("CHAOS");
        rows(runId).round(round).trophies(9);
        JsonNode before = run(runId);
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(battleEnded(replay).get("winner").asString()).isEqualTo("LEFT");
        assertThat(replay.get("outcome").asString()).isEqualTo("WIN");
        assertThat(replay.get("trophyDelta").asInt()).isEqualTo(1);
        assertThat(replay.get("heartsRemaining").asInt()).isEqualTo(5);
        assertThat(replay.get("runStatus").asString()).isEqualTo("IN_PROGRESS");
        JsonNode after = run(runId);
        assertThat(after.get("trophies").asInt()).isEqualTo(10);
        assertThat(after.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(after.get("phase").asString()).isEqualTo("VICTORY_CHOICE");
        assertThat(after.get("round").asInt()).isEqualTo(round);
        assertThat(after.get("gold").asInt()).isEqualTo(before.get("gold").asInt());
        assertThat(after.get("economy").get("lastIncome")).isEqualTo(before.get("economy").get("lastIncome"));
        assertThat(after.get("shop")).isEqualTo(before.get("shop"));
    }
    @Test
    void t4_stm1_heartsReachingZeroEndTheRunInGameOverWithoutAdvancingTheRound() {
        JsonNode replay = fightToGameOver();
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(battleEnded(replay).get("winner").asString()).isEqualTo("RIGHT");
        assertThat(replay.get("outcome").asString()).isEqualTo("LOSS");
        assertThat(replay.get("trophyDelta").asInt()).isZero();
        assertThat(replay.get("heartsRemaining").asInt()).isZero();
        assertThat(replay.get("runStatus").asString()).isEqualTo("GAME_OVER");
        JsonNode after = run(replay.get("runId").asString());
        assertThat(after.get("hearts").asInt()).isZero();
        assertThat(after.get("status").asString()).isEqualTo("GAME_OVER");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(7);
    }
    @Test
    void t4_stm1_everyShopGridCraftingAndFightMutationOfAnEndedRunIs422WrongPhaseAndChangesNothing() {
        String runId = fightToGameOver().get("runId").asString();
        RunRows rows = rows(runId);
        String fish = rows.id("fish0001");
        String bag = rows.bagId("STARTER_BACKPACK");
        String place = "{\"itemInstanceId\":\"%s\",\"anchor\":{\"x\":2,\"y\":2},\"rotation\":0}".formatted(fish);
        assertRejectedUnchanged(runId, "shop/buy", "{\"slotIndex\":0,\"destination\":{\"type\":\"STORAGE\"}}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/sell", "{\"instanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/roll", "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/reserve", "{\"slotIndex\":0,\"reserved\":true}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/place", place, 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/rotate", "{\"itemInstanceId\":\"%s\",\"rotation\":90}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/storage", "{\"itemInstanceId\":\"%s\"}".formatted(fish), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/bags/place",
                "{\"bagInstanceId\":\"%s\",\"anchor\":{\"x\":0,\"y\":0},\"rotation\":0}".formatted(bag), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "crafting/locks",
                "{\"primaryInstanceId\":\"%s\",\"secondaryInstanceId\":\"%s\",\"locked\":true}".formatted(fish, bag), 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, BATTLES, "", 422, "WRONG_PHASE");
        assertThat(countFor("battles", runId)).isEqualTo(1);
    }
    @Test
    void t4_gdd1_1_stm1_aStandardRunThatDrawsRound18UnderTenTrophiesEndsInGameOverWithoutRound19() {
        ghostWithoutItemsIn(LAST_ROUND);
        String runId = createRun("CHAOS");
        RunRows rows = rows(runId).round(LAST_ROUND).trophies(9).withoutItems().storedItem("fish0001", "DRIED_FISH");
        JsonNode before = run(runId);
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(battleEnded(replay).get("winner").asString()).isEqualTo("DRAW");
        assertThat(replay.get("outcome").asString()).isEqualTo("DRAW");
        assertThat(replay.get("trophyDelta").asInt()).isZero();
        assertThat(replay.get("heartsRemaining").asInt()).isEqualTo(5);
        assertThat(replay.get("runStatus").asString()).isEqualTo("GAME_OVER");
        JsonNode after = run(runId);
        assertThat(after.get("status").asString()).isEqualTo("GAME_OVER");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(LAST_ROUND);
        assertThat(after.get("hearts").asInt()).isEqualTo(5);
        assertThat(after.get("trophies").asInt()).isEqualTo(9);
        assertThat(after.get("gold").asInt()).isEqualTo(before.get("gold").asInt());
        assertThat(after.get("shop")).isEqualTo(before.get("shop"));
        String place = "{\"itemInstanceId\":\"%s\",\"anchor\":{\"x\":2,\"y\":2},\"rotation\":0}".formatted(rows.id("fish0001"));
        assertRejectedUnchanged(runId, "shop/roll", "", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "shop/buy", "{\"slotIndex\":0,\"destination\":{\"type\":\"STORAGE\"}}", 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, "grid/place", place, 422, "WRONG_PHASE");
        assertRejectedUnchanged(runId, BATTLES, "", 422, "WRONG_PHASE");
    }
    @Test
    void t4_gdd1_1_stm1_reachingTenTrophiesInRound18EndsTheRunInVictory() {
        ghostWithoutItemsIn(LAST_ROUND);
        String runId = createRun("CHAOS");
        rows(runId).round(LAST_ROUND).trophies(9);
        JsonNode replay = fightOk(runId);
        assertThat(battleEnded(replay).get("winner").asString()).isEqualTo("LEFT");
        assertThat(replay.get("runStatus").asString()).isEqualTo("VICTORY");
        JsonNode after = run(runId);
        assertThat(after.get("trophies").asInt()).isEqualTo(10);
        assertThat(after.get("status").asString()).isEqualTo("VICTORY");
        assertThat(after.get("phase").asString()).isEqualTo("ENDED");
        assertThat(after.get("round").asInt()).isEqualTo(LAST_ROUND);
    }
    private void ghostWithoutItemsIn(int round) {
        noGhostsInRound(round);
        ghostFightsIn(round, "CHAOS", RunRows::withoutItems);
    }
    private JsonNode fightToGameOver() {
        int round = 7;
        noGhostsInRound(round);
        ghostFightsIn(round, "CHAOS", rows -> { });
        String runId = createRun("CHAOS");
        rows(runId).round(round).hearts(1).withoutItems().storedItem("fish0001", "DRIED_FISH");
        return fightOk(runId);
    }
}
