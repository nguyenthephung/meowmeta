package dev.meowmeta.server.grid;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.RunRows;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class CraftingLockIntegrationTest extends GameServerIntegrationTest {
    private static final String LOCKS = "crafting/locks";

    @Test
    void t3_d2_twoPopCatsOnOneChiliGiveTheSmallerAnchorAGoldLineAndTheOtherABlueLine() {
        String runId = createRun("CHAOS");
        RunRows rows = twoPopCatsOnOneChili(runId);

        assertThat(lines(run(runId))).containsExactly(
                line(rows.id("popcata1"), rows.id("chili001"), "GOLD", false),
                line(rows.id("popcatb1"), rows.id("chili001"), "BLUE", false));
    }

    @Test
    void t3_d2_lockingTheGoldLineTurnsItBlueAndLocked() {
        String runId = createRun("CHAOS");
        RunRows rows = twoPopCatsOnOneChili(runId);

        JsonNode locked = mutateOk(runId, LOCKS, lock(rows.id("popcata1"), rows.id("chili001"), true));

        assertThat(lines(locked)).containsExactly(
                line(rows.id("popcata1"), rows.id("chili001"), "BLUE", true),
                line(rows.id("popcatb1"), rows.id("chili001"), "GOLD", false));
    }

    @Test
    void t3_d2_unlockingALockedLineRestoresTheD2Colors() {
        String runId = createRun("CHAOS");
        RunRows rows = twoPopCatsOnOneChili(runId);
        mutateOk(runId, LOCKS, lock(rows.id("popcata1"), rows.id("chili001"), true));

        JsonNode unlocked = mutateOk(runId, LOCKS, lock(rows.id("popcata1"), rows.id("chili001"), false));

        assertThat(lines(unlocked)).containsExactly(
                line(rows.id("popcata1"), rows.id("chili001"), "GOLD", false),
                line(rows.id("popcatb1"), rows.id("chili001"), "BLUE", false));
    }

    @Test
    void t3_lockingAPairThatIsNotARecipeLineIs422RecipeLinkNotFoundAndChangesNothing() {
        String runId = createRun("CHAOS");
        RunRows rows = twoPopCatsOnOneChili(runId);

        assertRejectedUnchanged(runId, LOCKS, lock(rows.id("chili001"), rows.id("popcata1"), true), 422, "RECIPE_LINK_NOT_FOUND");
        assertRejectedUnchanged(runId, LOCKS, lock(rows.id("popcata1"), rows.id("popcatb1"), true), 422, "RECIPE_LINK_NOT_FOUND");
    }

    @Test
    void t3_aSoldIngredientTakesItsLockWithIt() {
        String runId = createRun("CHAOS");
        RunRows rows = twoPopCatsOnOneChili(runId);
        mutateOk(runId, LOCKS, lock(rows.id("popcata1"), rows.id("chili001"), true));

        mutateOk(runId, "shop/sell", "{\"instanceId\":\"" + rows.id("popcata1") + "\"}");

        assertThat(lines(run(runId))).containsExactly(line(rows.id("popcatb1"), rows.id("chili001"), "GOLD", false));
        assertThat(jdbc.sql("SELECT count(*) FROM run_crafting_locks WHERE run_id = ?::uuid").param(runId).query(Long.class).single())
                .isZero();
    }

    private RunRows twoPopCatsOnOneChili(String runId) {
        return rows(runId).withoutItems()
                .gridItem("popcatb1", "POP_CAT", 4, 2, 0)
                .gridItem("chili001", "BIRD_EYE_CHILI", 3, 2, 0)
                .gridItem("popcata1", "POP_CAT", 2, 2, 0);
    }

    private static String lock(String primary, String secondary, boolean locked) {
        return "{\"primaryInstanceId\":\"%s\",\"secondaryInstanceId\":\"%s\",\"locked\":%s}".formatted(primary, secondary, locked);
    }

    private static String line(String primary, String secondary, String color, boolean locked) {
        return "POP_CAT_FLAMETHROWER " + primary + "+" + secondary + " " + color + (locked ? " locked" : "");
    }

    private static List<String> lines(JsonNode state) {
        List<String> lines = new ArrayList<>();
        for (JsonNode link : state.get("backpack").get("recipeLinks")) {
            lines.add(link.get("recipeCode").asString() + " " + link.get("primaryInstanceId").asString() + "+"
                    + link.get("secondaryInstanceId").asString() + " " + link.get("color").asString()
                    + (link.get("locked").asBoolean() ? " locked" : ""));
        }
        return lines;
    }
}
