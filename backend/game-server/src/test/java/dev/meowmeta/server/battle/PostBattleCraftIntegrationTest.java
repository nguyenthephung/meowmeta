package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.RunRows;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
class PostBattleCraftIntegrationTest extends BattleIntegrationTest {
    @Test
    void t4_d2_aGoldBelugaPiggyBankLineCraftsTycoonBelugaAtTheBelugaAnchorAndBothIngredientsLeaveTheRun() {
        String runId = createRun("RICH");
        RunRows rows = belugaAndPiggyBank(runId, 2, 2, 3, 2);
        JsonNode lines = run(runId).get("backpack").get("recipeLinks");
        assertThat(lines).hasSize(1);
        assertThat(lines.get(0).get("color").asString()).isEqualTo("GOLD");
        JsonNode crafted = fightOk(runId).get("crafted");
        assertThat(crafted).hasSize(1);
        JsonNode result = crafted.get(0);
        assertThat(result.get("recipeCode").asString()).isEqualTo("TYCOON_BELUGA");
        assertThat(result.get("resultItemCode").asString()).isEqualTo("TYCOON_BELUGA");
        assertThat(result.get("placedIn").asString()).isEqualTo("GRID");
        JsonNode after = run(runId);
        JsonNode tycoon = placement(after, "items", "itemInstanceId", result.get("resultInstanceId").asString());
        assertThat(tycoon.get("itemCode").asString()).isEqualTo("TYCOON_BELUGA");
        assertThat(anchored(after.get("backpack").get("items"), "itemCode")).contains("TYCOON_BELUGA@2,2");
        assertThat(tycoon.get("rotation").asInt()).isZero();
        assertThat(instanceIds(after)).doesNotContain(rows.id("beluga01"), rows.id("piggy001")).contains(rows.id("helmet01"));
        assertThat(after.get("backpack").get("recipeLinks")).isEmpty();
    }
    @Test
    void t4_d2_aResultThatDoesNotFitAtThePrimaryAnchorIsPlacedInTheStorageBox() {
        String runId = createRun("RICH");
        RunRows rows = belugaAndPiggyBank(runId, 5, 2, 4, 3);
        JsonNode crafted = fightOk(runId).get("crafted");
        assertThat(crafted).hasSize(1);
        JsonNode result = crafted.get(0);
        assertThat(result.get("placedIn").asString()).isEqualTo("STORAGE");
        JsonNode after = run(runId);
        JsonNode stored = placement(after, "storage", "instanceId", result.get("resultInstanceId").asString());
        assertThat(stored.get("itemCode").asString()).isEqualTo("TYCOON_BELUGA");
        assertThat(instanceIds(after)).doesNotContain(rows.id("beluga01"), rows.id("piggy001"));
    }
    @Test
    void t4_gdd2_3_aLockedLineIsNotCraftedAndKeepsBothIngredients() {
        String runId = createRun("RICH");
        RunRows rows = belugaAndPiggyBank(runId, 2, 2, 3, 2);
        mutateOk(runId, "crafting/locks", "{\"primaryInstanceId\":\"%s\",\"secondaryInstanceId\":\"%s\",\"locked\":true}"
                .formatted(rows.id("beluga01"), rows.id("piggy001")));
        assertThat(fightOk(runId).get("crafted")).isEmpty();
        JsonNode after = run(runId);
        assertThat(instanceIds(after)).contains(rows.id("beluga01"), rows.id("piggy001"));
        JsonNode line = after.get("backpack").get("recipeLinks").get(0);
        assertThat(line.get("color").asString()).isEqualTo("BLUE");
        assertThat(line.get("locked").asBoolean()).isTrue();
    }
    private RunRows belugaAndPiggyBank(String runId, int belugaX, int belugaY, int piggyX, int piggyY) {
        return rows(runId).withoutItems()
                .gridItem("helmet01", "MOTORBIKE_HELMET", 6, 2, 0)
                .gridItem("beluga01", "BELUGA", belugaX, belugaY, 0)
                .gridItem("piggy001", "PIGGY_BANK", piggyX, piggyY, 0);
    }
}
