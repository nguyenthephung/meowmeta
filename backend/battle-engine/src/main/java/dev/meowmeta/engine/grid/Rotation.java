package dev.meowmeta.engine.grid;

import java.util.List;

/** D3 clockwise quarter turns: each turn maps {@code (dx, dy) -> (-dy, dx)}, then shifts the shape back to min x = min y = 0. */
public enum Rotation {
    R0(0),
    R90(90),
    R180(180),
    R270(270);

    private final int degrees;

    Rotation(int degrees) {
        this.degrees = degrees;
    }

    public static Rotation ofDegrees(int degrees) {
        for (Rotation rotation : values()) {
            if (rotation.degrees == degrees) {
                return rotation;
            }
        }
        throw new IllegalArgumentException("rotation must be 0, 90, 180 or 270 degrees: " + degrees);
    }

    public int degrees() {
        return degrees;
    }

    public Rotation clockwise() {
        return values()[(ordinal() + 1) % values().length];
    }

    public Polyomino apply(Polyomino shape) {
        List<Cell> turned = shape.cells().stream().map(this::turn).toList();
        Cell shift = minCorner(turned);
        return new Polyomino(turned.stream().map(cell -> cell.minus(shift)).toList());
    }

    /** Maps a cell attached to {@code shape}, such as a star slot, through the same turn and normalization shift. */
    public Cell carry(Polyomino shape, Cell attached) {
        return turn(attached).minus(minCorner(shape.cells().stream().map(this::turn).toList()));
    }

    private Cell turn(Cell cell) {
        Cell turned = cell;
        for (int quarter = 0; quarter < ordinal(); quarter++) {
            turned = new Cell(-turned.y(), turned.x());
        }
        return turned;
    }

    private static Cell minCorner(List<Cell> cells) {
        return new Cell(
                cells.stream().mapToInt(Cell::x).min().orElseThrow(),
                cells.stream().mapToInt(Cell::y).min().orElseThrow());
    }
}
