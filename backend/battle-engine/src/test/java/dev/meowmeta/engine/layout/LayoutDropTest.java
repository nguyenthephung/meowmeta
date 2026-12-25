package dev.meowmeta.engine.layout;

import static dev.meowmeta.engine.layout.LayoutFixtures.layout;
import static dev.meowmeta.engine.layout.LayoutFixtures.openRectangle;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import dev.meowmeta.engine.grid.PlacementViolation;
import dev.meowmeta.engine.grid.Rotation;
import org.junit.jupiter.api.Test;

class LayoutDropTest {
    @Test
    void statechart2_dropOnFreeOpenCellsPlacesTheItem() {
        Layout before = layout(openRectangle(2, 2, 4, 3), placed("huhcat01", "HUH_CAT", 2, 2));

        DropResult result = before.drop(placed("popcat01", "POP_CAT", 3, 2));

        assertThat(result).isInstanceOfSatisfying(DropResult.Placed.class, dropped -> assertThat(dropped.layout().items())
                .containsExactly(placed("huhcat01", "HUH_CAT", 2, 2), placed("popcat01", "POP_CAT", 3, 2)));
    }

    @Test
    void statechart2_dropOverExactlyOneItemSwapsThatItemOut() {
        Layout before = layout(openRectangle(2, 2, 4, 3),
                placed("huhcat01", "HUH_CAT", 2, 2),
                placed("piggy001", "PIGGY_BANK", 4, 4));

        DropResult result = before.drop(placed("helmet01", "MOTORBIKE_HELMET", 2, 2));

        assertThat(result).isInstanceOfSatisfying(DropResult.Swapped.class, swapped -> {
            assertThat(swapped.displaced()).isEqualTo(placed("huhcat01", "HUH_CAT", 2, 2));
            assertThat(swapped.layout().items()).containsExactly(
                    placed("piggy001", "PIGGY_BANK", 4, 4), placed("helmet01", "MOTORBIKE_HELMET", 2, 2));
        });
    }

    @Test
    void statechart2_dropOverOneItemOnTwoOfItsCellsStillSwapsOnlyThatItem() {
        Layout before = layout(openRectangle(2, 2, 4, 3), placed("helmet01", "MOTORBIKE_HELMET", 2, 2));

        DropResult result = before.drop(placed("spear001", "PIXEL_PIG_SPEAR", Rotation.R0, 3, 2));

        assertThat(result).isInstanceOfSatisfying(DropResult.Swapped.class,
                swapped -> assertThat(swapped.displaced().id()).isEqualTo(new InstanceId("helmet01")));
    }

    @Test
    void statechart2_dropOverTwoItemsIsRejectedAsOverlap() {
        Layout before = layout(openRectangle(2, 2, 4, 3),
                placed("huhcat01", "HUH_CAT", 2, 2),
                placed("piggy001", "PIGGY_BANK", 3, 3));

        assertThat(before.drop(placed("helmet01", "MOTORBIKE_HELMET", 2, 2)))
                .isEqualTo(new DropResult.Rejected(PlacementViolation.OVERLAP));
    }

    @Test
    void statechart2_dropOnALockedCellOrOffTheGridIsRejected() {
        Layout before = layout(openRectangle(2, 2, 4, 3));

        assertThat(before.drop(placed("huhcat01", "HUH_CAT", 1, 2)))
                .isEqualTo(new DropResult.Rejected(PlacementViolation.ON_LOCKED_CELL));
        assertThat(before.drop(placed("helmet01", "MOTORBIKE_HELMET", 8, 6)))
                .isEqualTo(new DropResult.Rejected(PlacementViolation.OUT_OF_BOUNDS));
    }

    @Test
    void statechart2_droppingAnInstanceThatIsAlreadyPlacedIsAProgrammingError() {
        Layout before = layout(openRectangle(2, 2, 4, 3), placed("huhcat01", "HUH_CAT", 2, 2));

        assertThatIllegalArgumentException().isThrownBy(() -> before.drop(placed("huhcat01", "HUH_CAT", 4, 4)));
    }
}
