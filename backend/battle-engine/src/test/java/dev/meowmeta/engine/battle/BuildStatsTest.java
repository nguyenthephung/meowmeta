package dev.meowmeta.engine.battle;
import static dev.meowmeta.engine.battle.BattleFixtures.bagAt;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.battle.BattleFixtures.starterBackpack;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;
import org.junit.jupiter.api.Test;
class BuildStatsTest {
    @Test
    void gdd7_1_anEmptyBackpackOnlyHasTheBaseStaminaRegen() {
        assertThat(stats(loadout(BattleFixtures.HUGE_HP))).isEqualTo(new BuildStats(0, 0, 1_000));
    }
    @Test
    void gdd7_1_popCatAloneDealsTwoThousandDpsMilli() {
        BuildStats stats = stats(loadout(BattleFixtures.HUGE_HP, at("popcat01", "POP_CAT", 1, 0)));
        assertThat(stats.dpsMilli()).isEqualTo(2_000);
        assertThat(stats.staminaUseMilliPerSec()).isEqualTo(400);
        assertThat(stats.staminaRegenMilliPerSec()).isEqualTo(1_000);
    }
    @Test
    void gdd7_1_foodOnAPopCatStarRaisesItsSpeedToElevenHundredAndDpsToTwentyTwoHundred() {
        BuildStats stats = stats(loadout(BattleFixtures.HUGE_HP,
                at("popcat01", "POP_CAT", 1, 0),
                at("chili001", "BIRD_EYE_CHILI", 0, 0)));
        assertThat(stats.dpsMilli()).isEqualTo(2_200);
        assertThat(stats.staminaUseMilliPerSec()).isEqualTo(440);
    }
    @Test
    void gdd7_1_passiveStarDamageBonusAndSpeedModifierBothCountForTheTarget() {
        BuildStats stats = stats(loadout(BattleFixtures.HUGE_HP,
                at("bongo001", "BONGO_CAT", 0, 0),
                at("spear001", "PIXEL_PIG_SPEAR", 0, 1)));
        assertThat(stats.dpsMilli()).isEqualTo((19 * 500 + 1_000) * 110 * 10 / 2_400);
        assertThat(stats.staminaUseMilliPerSec()).isEqualTo(1_400 * 110 * 10 / 2_400);
    }
    @Test
    void gdd7_1_bagContentsSpeedModifierAppliesToTheChaosStarterLayout() {
        Loadout chaos = loadout(
                List.of(starterBackpack("bag00001", 2, 2), bagAt("bag00002", "CHAOS_POTTY_BAG", 6, 2)),
                at("popcat01", "POP_CAT", 6, 2),
                at("sandal01", "HONEYCOMB_SANDAL", 7, 2));
        BuildStats stats = stats(chaos);
        assertThat(stats.dpsMilli()).isEqualTo(4_000 * 110 * 10 / 2_000 + 5_000 * 110 * 10 / 1_900);
        assertThat(stats.staminaUseMilliPerSec()).isEqualTo(800 * 110 * 10 / 2_000 + 900 * 110 * 10 / 1_900);
        assertThat(stats.staminaRegenMilliPerSec()).isEqualTo(1_000);
    }
    @Test
    void gdd7_1_staminaRegenAddsOnCooldownStaminaAtItemSpeedAndEveryMsStaminaOfItemsAndBags() {
        Loadout withStamina = loadout(
                List.of(starterBackpack("bag00001", 0, 0), bagAt("belt0001", "BELT_POUCH", 8, 0)),
                at("milktea1", "BUBBLE_MILK_TEA", 0, 0),
                at("fish0001", "DRIED_FISH", 1, 0),
                at("powerbk1", "POWER_BANK", 3, 0));
        BuildStats stats = stats(withStamina);
        int milkTeaAtFoodComboSpeed = 600 * 110 * 10 / 4_000;
        int powerBank = 800 * 1_000 / 3_000;
        int beltPouch = 500 * 1_000 / 5_000;
        assertThat(stats.staminaRegenMilliPerSec()).isEqualTo(1_000 + milkTeaAtFoodComboSpeed + powerBank + beltPouch);
    }
    @Test
    void gdd7_1_everyMsDamageBonusIsNotPassiveSoItDoesNotRaiseDps() {
        BuildStats stats = stats(loadout(BattleFixtures.HUGE_HP,
                at("powerbk1", "POWER_BANK", 0, 0),
                at("popcat01", "POP_CAT", 1, 0)));
        assertThat(stats.dpsMilli()).isEqualTo(2_000);
    }
    @Test
    void apiContract_buildStatsAreNonNegative() {
        assertThatThrownBy(() -> new BuildStats(-1, 0, 1_000)).isInstanceOf(IllegalArgumentException.class);
    }
    private static BuildStats stats(Loadout loadout) {
        return BuildStats.of(LayoutFixtures.CATALOG.rules(), loadout);
    }
    private static PlacedItem at(String id, String code, int x, int y) {
        return new PlacedItem(new InstanceId(id), LayoutFixtures.item(code), Rotation.R0, new Cell(x, y));
    }
}
