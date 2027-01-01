package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.server.RunRows;
import dev.meowmeta.server.catalog.GameCatalog;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
class MatchmakingIntegrationTest extends BattleIntegrationTest {
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final List<String> EARLY_BOTS = List.of("CHAOS_EARLY", "RICH_EARLY", "EMO_EARLY", "TECH_EARLY");
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3})
    void t0b_gdd1_3_withNoGhostOfTheRoundTheOpponentIsTheEarlyBotDrawMod4WithItsTemplateLayoutAndRoundMaxHp(int templateIndex) {
        int round = 3;
        noGhostsNear(round);
        String runId = createRun("TECH");
        rows(runId).round(round).seed(seedPicking(round, EARLY_BOTS.size(), templateIndex));
        JsonNode replay = fightOk(runId);
        BotTemplate template = template(EARLY_BOTS.get(templateIndex));
        String botClass = template.classCode().name();
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("BOT");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo(botClass);
        JsonNode started = battleStarted(replay);
        assertThat(started.get("rightHero").get("classCode").asString()).isEqualTo(botClass);
        assertThat(started.get("rightHero").get("maxHp").asInt()).isEqualTo(maxHp(round));
        assertThat(anchored(started.get("rightGrid").get("bags"), "bagCode")).containsExactlyInAnyOrderElementsOf(
                template.bags().stream().map(bag -> bag.bag().code().value() + "@" + bag.anchor().x() + "," + bag.anchor().y()).toList());
        assertThat(anchored(started.get("rightGrid").get("items"), "itemCode")).containsExactlyInAnyOrderElementsOf(
                template.items().stream().map(item -> item.item().code().value() + "@" + item.anchor().x() + "," + item.anchor().y()).toList());
        assertThat(lastBot(runId)).isEqualTo(template.code().value());
    }
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2})
    void t0b_gdd1_3_theTemplateOfThePreviousBotBattleLeavesThePool(int templateIndex) {
        int round = 4;
        noGhostsNear(round);
        String runId = createRun("EMO");
        rows(runId).round(round).seed(seedPicking(round, 3, templateIndex)).lastBot("RICH_EARLY");
        List<String> withoutRich = List.of("CHAOS_EARLY", "EMO_EARLY", "TECH_EARLY");
        fightOk(runId);
        assertThat(lastBot(runId)).isEqualTo(withoutRich.get(templateIndex));
    }
    @Test
    void t0b_gdd1_3_aGhostBattleClearsTheLastBotTemplate() {
        int round = 6;
        noGhostsNear(round);
        saneGhostFightsIn(round, "EMO", rows -> { });
        String runId = createRun("CHAOS");
        rows(runId).round(round).lastBot("CHAOS_MID");
        assertThat(fightOk(runId).get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(lastBot(runId)).isNull();
    }
    @Test
    void t0b_gdd1_3_theGhostSnapshotStoresTheRunTrophiesAtFightBeforeTheResult() {
        int round = 7;
        noGhostsNear(round);
        String runId = createRun("RICH");
        saneBoard(rows(runId).round(round).trophies(4));
        fightOk(runId);
        assertThat(jdbc.sql("SELECT trophies FROM ghosts WHERE run_id = ?::uuid AND round = ?").params(runId, round)
                .query(Integer.class).single()).isEqualTo(4);
    }
    @ParameterizedTest
    @CsvSource({"RICH, 7, 8", "EMO, 7, 7"})
    void t1_gdd1_3_theGhostSnapshotStoresTheRunGoldAfterShopEnd(String classCode, int goldAtFight, int expectedGhostGold) {
        int round = 7;
        noGhostsNear(round);
        String runId = createRun(classCode);
        saneBoard(rows(runId).round(round).gold(goldAtFight));
        fightOk(runId);
        assertThat(jdbc.sql("SELECT gold FROM ghosts WHERE run_id = ?::uuid AND round = ?").params(runId, round)
                .query(Integer.class).single()).isEqualTo(expectedGhostGold);
    }

    @ParameterizedTest
    @CsvSource({"0, EMO", "1, TECH"})
    void t0b_gdd1_3_withGhostsOfZeroThreeAndFiveTrophiesARunOfFourMeetsNearCandidateDrawMod2(int index, String expectedClass) {
        int round = 8;
        ghostsWithZeroThreeAndFiveTrophies(round);
        String runId = createRun("RICH");
        rows(runId).round(round).trophies(4).seed(seedPicking(round, 2, index));
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo(expectedClass);
    }
    @Test
    void t0b_gdd1_3_aSeedThatWouldPickTheZeroTrophyGhostAmongAllThreeStillMeetsThreeOrFive() {
        int round = 8;
        ghostsWithZeroThreeAndFiveTrophies(round);
        String runId = createRun("RICH");
        rows(runId).round(round).trophies(4).seed(seedPicking(round, 3, 0));
        assertThat(fightOk(runId).get("opponent").get("classCode").asString()).isIn("EMO", "TECH");
    }
    private void ghostsWithZeroThreeAndFiveTrophies(int round) {
        noGhostsNear(round);
        saneGhostFightsIn(round, "CHAOS", rows -> rows.trophies(0));
        saneGhostFightsIn(round, "EMO", rows -> rows.trophies(3));
        saneGhostFightsIn(round, "TECH", rows -> rows.trophies(5));
    }
    @Test
    void t0b_gdd1_3_withNoGhostWithinOneTrophyTheOpponentIsAnyGhostOfTheRound() {
        int round = 9;
        noGhostsNear(round);
        saneGhostFightsIn(round, "CHAOS", rows -> rows.trophies(0));
        String runId = createRun("RICH");
        rows(runId).round(round).trophies(4);
        JsonNode replay = fightOk(runId);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo("CHAOS");
    }
    private String lastBot(String runId) {
        return jdbc.sql("SELECT last_bot_code FROM runs WHERE run_id = ?::uuid").param(runId)
                .query((row, index) -> Optional.ofNullable(row.getString(1))).single().orElse(null);
    }
    private static BotTemplate template(String code) {
        return CATALOG.bots().templates().stream().filter(template -> template.code().value().equals(code)).findFirst().orElseThrow();
    }
    @Test
    void t4_gdd1_3_theGhostARunJustStoredIsNeverItsOwnOpponent() {
        int round = 3;
        noGhostsNear(round);
        String runId = createRun("EMO");
        saneBoard(rows(runId).round(round));
        JsonNode replay = fightOk(runId);
        assertThat(jdbc.sql("SELECT count(*) FROM ghosts WHERE run_id = ?::uuid AND round = ?").params(runId, round)
                .query(Long.class).single()).isEqualTo(1);
        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("BOT");
    }
    @Test
    void t4_gdd1_3_aGhostOfTheSameRoundFromAnotherRunFightsWithTheGridItSnapshottedWithoutItsStorageBox() {
        int round = 4;
        noGhostsNear(round);
        JsonNode ghostReplay = saneGhostFightsIn(round, "EMO", rows -> rows.storedItem("chili001", "BIRD_EYE_CHILI"));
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
        noGhostsNear(round);
        JsonNode first = saneGhostFightsIn(round, "EMO", rows -> { });
        JsonNode second = saneGhostFightsIn(round, "TECH", rows -> { });
        assertThat(battleStarted(second).get("rightGrid")).isEqualTo(battleStarted(first).get("leftGrid"));
        String picksSecondOfTwo = createRun("CHAOS");
        saneBoard(rows(picksSecondOfTwo).round(round).seed(seedPicking(round, 2, 1)));
        assertThat(battleStarted(fightOk(picksSecondOfTwo)).get("rightGrid")).isEqualTo(battleStarted(second).get("leftGrid"));
        String picksFirstOfThree = createRun("RICH");
        rows(picksFirstOfThree).round(round).seed(seedPicking(round, 3, 0));
        assertThat(battleStarted(fightOk(picksFirstOfThree)).get("rightGrid")).isEqualTo(battleStarted(first).get("leftGrid"));
    }

    @Test
    void t7_2_underValueBoardIsNotSavedToGhostPoolWhileBattleReplayAndOutboxStillSucceed() {
        int round = 5;
        noGhostsNear(round);
        String weakRun = createRun("EMO");
        rows(weakRun).round(round);
        JsonNode replay = fightOk(weakRun);

        assertThat(replay.get("battleId").asString()).isNotBlank();
        assertThat(jdbc.sql("SELECT count(*) FROM ghosts WHERE run_id = ?::uuid").param(weakRun).query(Long.class).single()).isEqualTo(0);
        assertThat(countFor("battles", weakRun)).isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM analytics_outbox WHERE battle_id = ?::uuid")
                .param(replay.get("battleId").asString()).query(Long.class).single()).isEqualTo(1);

        String validRun = createRun("CHAOS");
        saneBoard(rows(validRun).round(round));
        fightOk(validRun);
        assertThat(jdbc.sql("SELECT balance_version FROM ghosts WHERE run_id = ?::uuid AND round = ?")
                .params(validRun, round).query(String.class).single()).isEqualTo("6.5");
        assertThat(jdbc.sql("SELECT source FROM ghosts WHERE run_id = ?::uuid AND round = ?")
                .params(validRun, round).query(String.class).single()).isEqualTo("PLAYER");
    }

    @Test
    void t7_2_ghostsWithOlderBalanceVersionAreIgnoredByMatchmaker() {
        int round = 6;
        noGhostsNear(round);
        saneGhostFightsIn(round, "EMO", rows -> { });
        jdbc.sql("UPDATE ghosts SET balance_version = '6.0' WHERE round = ?").param(round).update();

        String fighter = createRun("TECH");
        rows(fighter).round(round);
        JsonNode replay = fightOk(fighter);

        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("BOT");
    }

    @Test
    void t7_2_seedBotGhostWithNullRunIdIsMatchedByPlayer() {
        int round = 6;
        noGhostsNear(round);
        String seedKey = "test:6.5:TECH:R06";
        jdbc.sql("DELETE FROM ghosts WHERE seed_key = ?").param(seedKey).update();
        long ghostId = jdbc.sql("""
                        INSERT INTO ghosts (run_id, round, class_code, trophies, gold, balance_version, source, seed_key)
                        VALUES (NULL, ?, 'TECH', 3, 2, '6.5', 'SEED_BOT', ?)
                        RETURNING ghost_id""")
                .params(round, seedKey)
                .query(Long.class)
                .single();
        jdbc.sql("""
                        INSERT INTO ghost_pieces (ghost_id, piece_order, instance_id, kind, code, anchor_x, anchor_y, rotation)
                        VALUES (?, 0, 'seedbag01', 'BAG', 'STARTER_BACKPACK', 2, 2, 0),
                               (?, 1, 'seeditm01', 'ITEM', 'SUPREME_GIGACHAD_CAT', 2, 2, 0),
                               (?, 2, 'seeditm02', 'ITEM', 'GALAXY_NYAN_CAT', 4, 2, 0)""")
                .params(ghostId, ghostId, ghostId)
                .update();

        String fighter = createRun("CHAOS");
        rows(fighter).round(round);
        JsonNode replay = fightOk(fighter);

        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo("TECH");
    }

    @Test
    void t7_2_matchesAdjacentRoundGhostInSlidingWindowWhenSameRoundIsEmpty() {
        int round = 10;
        noGhostsInRange(8, 12);
        saneGhostFightsIn(11, "EMO", rows -> { });

        String fighter = createRun("CHAOS");
        rows(fighter).round(round);
        JsonNode replay = fightOk(fighter);

        assertThat(replay.get("opponent").get("kind").asString()).isEqualTo("GHOST");
        assertThat(replay.get("opponent").get("classCode").asString()).isEqualTo("EMO");

        noGhostsInRange(8, 12);
        saneGhostFightsIn(12, "RICH", rows -> { });
        String distantFighter = createRun("TECH");
        rows(distantFighter).round(round);
        JsonNode distantReplay = fightOk(distantFighter);

        assertThat(distantReplay.get("opponent").get("kind").asString()).isEqualTo("BOT");
    }

    private void noGhostsNear(int round) {
        noGhostsInRange(Math.max(1, round - 1), Math.min(18, round + 1));
    }

    private void noGhostsInRange(int minRound, int maxRound) {
        jdbc.sql("DELETE FROM ghosts WHERE round BETWEEN ? AND ?").params(minRound, maxRound).update();
    }

    private JsonNode saneGhostFightsIn(int round, String classCode, Consumer<RunRows> arrange) {
        return ghostFightsIn(round, classCode, rows -> {
            saneBoard(rows);
            arrange.accept(rows);
        });
    }

    private static RunRows saneBoard(RunRows rows) {
        return rows
                .gridItem("sane0001", "SUPREME_GIGACHAD_CAT", 2, 2, 0)
                .gridItem("sane0002", "GALAXY_NYAN_CAT", 4, 2, 0);
    }
}
