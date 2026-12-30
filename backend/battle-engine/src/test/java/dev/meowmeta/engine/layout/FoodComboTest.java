package dev.meowmeta.engine.layout;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.fullGrid;
import static dev.meowmeta.engine.layout.LayoutFixtures.layout;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Permille;
import org.junit.jupiter.api.Test;

class FoodComboTest {
    private static final FoodCombo COMBO = new FoodCombo(CATALOG.rules().foodCombo());

    @Test
    void a3_eachDistinctAdjacentFoodCodeAddsOneHundredPermille() {
        PlacedItem chili = placed("chili001", "BIRD_EYE_CHILI", 3, 3);
        PlacedItem fish = placed("fish0001", "DRIED_FISH", 2, 3);
        PlacedItem milkTea = placed("milktea1", "BUBBLE_MILK_TEA", 4, 2);
        Layout layout = layout(fullGrid(), chili, fish, milkTea);

        assertThat(COMBO.speedBonus(layout, chili)).isEqualTo(new Permille(200));
        assertThat(COMBO.speedBonus(layout, fish)).isEqualTo(new Permille(100));
        assertThat(COMBO.speedBonus(layout, milkTea)).isEqualTo(new Permille(100));
    }

    @Test
    void a3_twoCopiesOfOneAdjacentFoodCodeCountOnce() {
        PlacedItem chili = placed("chili001", "BIRD_EYE_CHILI", 3, 3);
        Layout layout = layout(fullGrid(), chili, placed("fish0001", "DRIED_FISH", 2, 3), placed("fish0002", "DRIED_FISH", 4, 3));

        assertThat(COMBO.speedBonus(layout, chili)).isEqualTo(new Permille(100));
    }

    @Test
    void a3_adjacentCopyOfTheSameFoodCodeDoesNotCount() {
        PlacedItem chili = placed("chili001", "BIRD_EYE_CHILI", 3, 3);
        Layout layout = layout(fullGrid(), chili, placed("chili002", "BIRD_EYE_CHILI", 4, 3));

        assertThat(COMBO.speedBonus(layout, chili)).isEqualTo(new Permille(0));
    }

    @Test
    void a3_diagonalFoodIsNotAdjacent() {
        PlacedItem chili = placed("chili001", "BIRD_EYE_CHILI", 3, 3);
        Layout layout = layout(fullGrid(), chili, placed("fish0001", "DRIED_FISH", 4, 4));

        assertThat(COMBO.speedBonus(layout, chili)).isEqualTo(new Permille(0));
    }

    @Test
    void a3_nonFoodItemGetsNoFoodCombo() {
        PlacedItem popCat = placed("popcat01", "POP_CAT", 3, 2);
        Layout layout = layout(fullGrid(), popCat, placed("chili001", "BIRD_EYE_CHILI", 2, 2));

        assertThat(COMBO.speedBonus(layout, popCat)).isEqualTo(new Permille(0));
    }
}
