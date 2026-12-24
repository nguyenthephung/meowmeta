package dev.meowmeta.engine.grid;

import java.util.Comparator;
import java.util.List;

public record Cell(int x, int y) {
    public static final Comparator<Cell> ROW_MAJOR = Comparator.comparingInt(Cell::y).thenComparingInt(Cell::x);

    public Cell plus(Cell offset) {
        return new Cell(x + offset.x, y + offset.y);
    }

    public Cell minus(Cell offset) {
        return new Cell(x - offset.x, y - offset.y);
    }

    public List<Cell> orthogonalNeighbours() {
        return List.of(new Cell(x, y - 1), new Cell(x + 1, y), new Cell(x, y + 1), new Cell(x - 1, y));
    }
}
