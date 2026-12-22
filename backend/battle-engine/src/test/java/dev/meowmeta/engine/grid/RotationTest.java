package dev.meowmeta.engine.grid;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class RotationTest {
    private static final Polyomino VERTICAL_1X2 = new Polyomino(List.of(new Cell(0, 0), new Cell(0, 1)));
    private static final Polyomino L_SHAPE = new Polyomino(List.of(new Cell(0, 0), new Cell(0, 1), new Cell(1, 1)));

    @Test
    void d3_rotationsAreTheFourClockwiseQuarterTurns() {
        assertThat(Rotation.values()).extracting(Rotation::degrees).containsExactly(0, 90, 180, 270);
        assertThat(Rotation.ofDegrees(270)).isEqualTo(Rotation.R270);
        assertThat(Rotation.R270.clockwise()).isEqualTo(Rotation.R0);
        assertThatThrownBy(() -> Rotation.ofDegrees(45)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void d3_quarterTurnMapsVerticalOneByTwoToHorizontalTwoByOne() {
        assertThat(Rotation.R90.apply(VERTICAL_1X2)).isEqualTo(new Polyomino(List.of(new Cell(0, 0), new Cell(1, 0))));
    }

    @Test
    void d3_quarterTurnAppliesMinusDyDxThenNormalizes() {
        assertThat(Rotation.R90.apply(L_SHAPE)).isEqualTo(new Polyomino(List.of(new Cell(0, 0), new Cell(1, 0), new Cell(0, 1))));
    }

    @Test
    void d3_anchorAfterRotationIsSmallestRowThenColumn() {
        Polyomino rotated = Rotation.R270.apply(L_SHAPE);

        assertThat(rotated).isEqualTo(new Polyomino(List.of(new Cell(1, 0), new Cell(0, 1), new Cell(1, 1))));
        assertThat(rotated.anchor()).isEqualTo(new Cell(1, 0));
    }

    @Test
    void d3_starCellRotatesWithTheItem() {
        Cell leftOfTopCell = new Cell(-1, 0);

        assertThat(Rotation.R90.carry(VERTICAL_1X2, leftOfTopCell)).isEqualTo(new Cell(1, -1));
        assertThat(Rotation.R180.carry(VERTICAL_1X2, leftOfTopCell)).isEqualTo(new Cell(1, 1));
        assertThat(Rotation.R0.carry(VERTICAL_1X2, leftOfTopCell)).isEqualTo(leftOfTopCell);
    }

    @Test
    void d3_fourQuarterTurnsRestoreTheOriginalShape() {
        Polyomino shape = L_SHAPE;
        for (int turn = 0; turn < 4; turn++) {
            shape = Rotation.R90.apply(shape);
        }
        assertThat(shape).isEqualTo(L_SHAPE);
    }
}
