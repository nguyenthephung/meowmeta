package dev.meowmeta.engine.grid;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class PolyominoTest {
    @Test
    void d3_cellOrderDoesNotChangeTheShape() {
        Polyomino listedDownward = new Polyomino(List.of(new Cell(0, 0), new Cell(0, 1)));
        Polyomino listedUpward = new Polyomino(List.of(new Cell(0, 1), new Cell(0, 0)));

        assertThat(listedDownward).isEqualTo(listedUpward);
    }

    @Test
    void d3_anchorIsTheCellWithSmallestRowThenColumn() {
        Polyomino lShape = new Polyomino(List.of(new Cell(0, 1), new Cell(1, 1), new Cell(1, 0)));

        assertThat(lShape.anchor()).isEqualTo(new Cell(1, 0));
    }

    @Test
    void d3_emptyShape_isRejected() {
        assertThatThrownBy(() -> new Polyomino(List.of())).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void d3_duplicateCells_areRejected() {
        assertThatThrownBy(() -> new Polyomino(List.of(new Cell(0, 0), new Cell(0, 0))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("duplicate");
    }

    @Test
    void d3_shapeNotShiftedToOrigin_isRejected() {
        assertThatThrownBy(() -> new Polyomino(List.of(new Cell(1, 0), new Cell(1, 1))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("normalized");
    }

    @Test
    void d3_disconnectedCells_areRejected() {
        assertThatThrownBy(() -> new Polyomino(List.of(new Cell(0, 0), new Cell(1, 1))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("4-connected");
    }
}
