package dev.meowmeta.engine.grid;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class BackpackTest {
    private static final Polyomino STARTER_BACKPACK = rectangle(4, 3);
    private static final Polyomino CLASS_BAG = rectangle(2, 2);
    private static final Polyomino ONE_BY_ONE = rectangle(1, 1);
    private static final Polyomino ONE_BY_TWO = rectangle(1, 2);
    private static final Polyomino ONE_BY_THREE = rectangle(1, 3);

    @Test
    void d3_startingLayoutOpensSixteenCells() {
        Backpack backpack = startingLayout();

        assertThat(backpack.openCells()).hasSize(16);
        assertThat(backpack.isOpen(new Cell(2, 2))).isTrue();
        assertThat(backpack.isOpen(new Cell(7, 3))).isTrue();
        assertThat(backpack.isOpen(new Cell(6, 4))).isFalse();
        assertThat(backpack.isOpen(new Cell(0, 0))).isFalse();
    }

    @Test
    void d3_itemOnOpenCellsIsPlaced() {
        PlacementResult result = startingLayout().placeItem(at(ONE_BY_TWO, Rotation.R0, 2, 2));

        assertThat(result).isInstanceOfSatisfying(PlacementResult.Placed.class, placed -> assertThat(placed.backpack().items())
                .singleElement()
                .satisfies(item -> assertThat(item.cells()).containsExactly(new Cell(2, 2), new Cell(2, 3))));
    }

    @Test
    void d3_itemMayStraddleTwoAdjacentBags() {
        assertThat(startingLayout().placeItem(at(ONE_BY_TWO, Rotation.R90, 5, 3))).isInstanceOf(PlacementResult.Placed.class);
    }

    @Test
    void d3_rotatedItemOccupiesRotatedCellsFromItsAnchor() {
        Placement spear = at(ONE_BY_THREE, Rotation.R90, 2, 2);

        assertThat(spear.cells()).containsExactly(new Cell(2, 2), new Cell(3, 2), new Cell(4, 2));
    }

    @Test
    void d3_itemLeavingTheSevenByNineGrid_isOutOfBounds() {
        Backpack backpack = startingLayout();

        assertThat(backpack.placeItem(at(ONE_BY_TWO, Rotation.R0, 8, 6))).isEqualTo(rejected(PlacementViolation.OUT_OF_BOUNDS));
        assertThat(backpack.placeItem(at(ONE_BY_ONE, Rotation.R0, -1, 3))).isEqualTo(rejected(PlacementViolation.OUT_OF_BOUNDS));
    }

    @Test
    void d3_itemOnCellWithoutBag_isOnLockedCell() {
        assertThat(startingLayout().placeItem(at(ONE_BY_TWO, Rotation.R90, 1, 2))).isEqualTo(rejected(PlacementViolation.ON_LOCKED_CELL));
    }

    @Test
    void d3_itemOverAnotherItem_overlaps() {
        Backpack withSpear = placed(startingLayout().placeItem(at(ONE_BY_THREE, Rotation.R0, 3, 2)));

        assertThat(withSpear.placeItem(at(ONE_BY_TWO, Rotation.R90, 2, 3))).isEqualTo(rejected(PlacementViolation.OVERLAP));
    }

    @Test
    void d3_rejectedPlacementLeavesTheBackpackUnchanged() {
        Backpack backpack = startingLayout();
        backpack.placeItem(at(ONE_BY_TWO, Rotation.R90, 1, 2));

        assertThat(backpack.items()).isEmpty();
    }

    @Test
    void d3_bagLeavingTheGrid_isOutOfBounds() {
        assertThat(Backpack.empty().placeBag(at(STARTER_BACKPACK, Rotation.R0, 6, 0))).isEqualTo(rejected(PlacementViolation.OUT_OF_BOUNDS));
    }

    @Test
    void d3_bagOverAnotherBag_overlaps() {
        assertThat(startingLayout().placeBag(at(CLASS_BAG, Rotation.R0, 5, 3))).isEqualTo(rejected(PlacementViolation.BAG_OVERLAP));
    }

    @Test
    void d3_bagModeRemovingAnEmptyBagClosesItsCells() {
        Backpack backpack = startingLayout();

        Backpack withoutClassBag = placed(backpack.removeBag(at(CLASS_BAG, Rotation.R0, 6, 2)));

        assertThat(withoutClassBag.bags()).containsExactly(at(STARTER_BACKPACK, Rotation.R0, 2, 2));
        assertThat(withoutClassBag.isOpen(new Cell(6, 2))).isFalse();
        assertThat(withoutClassBag.openCells()).hasSize(12);
    }

    @Test
    void d3_bagModeRemovingABagThatHoldsAnItem_isBagNotEmpty() {
        Backpack straddling = placed(startingLayout().placeItem(at(ONE_BY_TWO, Rotation.R90, 5, 3)));

        assertThat(straddling.removeBag(at(CLASS_BAG, Rotation.R0, 6, 2))).isEqualTo(rejected(PlacementViolation.BAG_NOT_EMPTY));
        assertThat(straddling.removeBag(at(STARTER_BACKPACK, Rotation.R0, 2, 2))).isEqualTo(rejected(PlacementViolation.BAG_NOT_EMPTY));
    }

    @Test
    void d3_bagModeRemovingABagThatIsNotPlaced_isAProgrammingError() {
        assertThatIllegalArgumentException().isThrownBy(() -> startingLayout().removeBag(at(CLASS_BAG, Rotation.R0, 0, 0)));
    }

    @Test
    void d3_bagModeMovingAnEmptyBagRotatesItOntoItsNewCells() {
        Backpack moved = placed(startingLayout().moveBag(at(STARTER_BACKPACK, Rotation.R0, 2, 2), at(STARTER_BACKPACK, Rotation.R90, 0, 0)));

        assertThat(moved.bags()).containsExactlyInAnyOrder(at(CLASS_BAG, Rotation.R0, 6, 2), at(STARTER_BACKPACK, Rotation.R90, 0, 0));
        assertThat(moved.isOpen(new Cell(2, 3))).isTrue();
        assertThat(moved.isOpen(new Cell(3, 2))).isFalse();
    }

    @Test
    void d3_bagModeMovingABagOntoCellsItAlreadyCovers_isAllowed() {
        Backpack moved = placed(startingLayout().moveBag(at(CLASS_BAG, Rotation.R0, 6, 2), at(CLASS_BAG, Rotation.R0, 6, 3)));

        assertThat(moved.isOpen(new Cell(6, 4))).isTrue();
        assertThat(moved.isOpen(new Cell(6, 2))).isFalse();
    }

    @Test
    void d3_bagModeMovingABagThatHoldsAnItem_isBagNotEmpty() {
        Backpack withItem = placed(startingLayout().placeItem(at(ONE_BY_ONE, Rotation.R0, 7, 3)));

        assertThat(withItem.moveBag(at(CLASS_BAG, Rotation.R0, 6, 2), at(CLASS_BAG, Rotation.R0, 0, 0)))
                .isEqualTo(rejected(PlacementViolation.BAG_NOT_EMPTY));
    }

    @Test
    void d3_bagModeMovingABagOntoAnotherBagOrOffTheGrid_isRejected() {
        Backpack backpack = startingLayout();
        Placement classBag = at(CLASS_BAG, Rotation.R0, 6, 2);

        assertThat(backpack.moveBag(classBag, at(CLASS_BAG, Rotation.R0, 5, 3))).isEqualTo(rejected(PlacementViolation.BAG_OVERLAP));
        assertThat(backpack.moveBag(classBag, at(CLASS_BAG, Rotation.R0, 8, 0))).isEqualTo(rejected(PlacementViolation.OUT_OF_BOUNDS));
    }

    private static Backpack startingLayout() {
        Backpack withStarter = placed(Backpack.empty().placeBag(at(STARTER_BACKPACK, Rotation.R0, 2, 2)));
        return placed(withStarter.placeBag(at(CLASS_BAG, Rotation.R0, 6, 2)));
    }

    private static Backpack placed(PlacementResult result) {
        assertThat(result).isInstanceOf(PlacementResult.Placed.class);
        return ((PlacementResult.Placed) result).backpack();
    }

    private static PlacementResult rejected(PlacementViolation violation) {
        return new PlacementResult.Rejected(violation);
    }

    private static Placement at(Polyomino shape, Rotation rotation, int x, int y) {
        return new Placement(shape, rotation, new Cell(x, y));
    }

    private static Polyomino rectangle(int width, int height) {
        List<Cell> cells = new ArrayList<>();
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                cells.add(new Cell(x, y));
            }
        }
        return new Polyomino(cells);
    }
}
