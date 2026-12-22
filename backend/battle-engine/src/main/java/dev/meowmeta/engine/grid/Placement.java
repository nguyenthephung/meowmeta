package dev.meowmeta.engine.grid;

import java.util.List;

/** A shape put on the grid: its rotated anchor cell lands on {@code anchor}. */
public record Placement(Polyomino shape, Rotation rotation, Cell anchor) {
    public List<Cell> cells() {
        Polyomino rotated = rotation.apply(shape);
        Cell offset = anchor.minus(rotated.anchor());
        return rotated.cells().stream().map(cell -> cell.plus(offset)).toList();
    }
}
