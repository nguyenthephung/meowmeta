package dev.meowmeta.engine.grid;

import java.util.List;

/** A shape put on the grid: its rotated anchor cell lands on {@code anchor}. */
public record Placement(Polyomino shape, Rotation rotation, Cell anchor) {
    public List<Cell> cells() {
        Cell offset = gridOffset();
        return rotation.apply(shape).cells().stream().map(cell -> cell.plus(offset)).toList();
    }

    /** Grid cell of a cell attached to the unrotated shape, such as a star slot, after this placement's rotation. */
    public Cell toGrid(Cell attached) {
        return rotation.carry(shape, attached).plus(gridOffset());
    }

    private Cell gridOffset() {
        return anchor.minus(rotation.apply(shape).anchor());
    }
}
