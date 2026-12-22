package dev.meowmeta.engine.grid;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** A D3 normalized polyomino: non-empty, duplicate-free, min x = min y = 0, 4-connected, cells in (y, x) order. */
public record Polyomino(List<Cell> cells) {
    public Polyomino {
        if (cells.isEmpty()) {
            throw new IllegalArgumentException("a polyomino needs at least one cell");
        }
        Set<Cell> distinct = new HashSet<>(cells);
        if (distinct.size() != cells.size()) {
            throw new IllegalArgumentException("duplicate cells in " + cells);
        }
        int minX = cells.stream().mapToInt(Cell::x).min().orElseThrow();
        int minY = cells.stream().mapToInt(Cell::y).min().orElseThrow();
        if (minX != 0 || minY != 0) {
            throw new IllegalArgumentException("cells must be normalized to min x = min y = 0: " + cells);
        }
        if (!isConnected(distinct)) {
            throw new IllegalArgumentException("cells must be 4-connected: " + cells);
        }
        cells = cells.stream().sorted(Cell.ROW_MAJOR).toList();
    }

    public Cell anchor() {
        return cells.getFirst();
    }

    public boolean contains(Cell cell) {
        return cells.contains(cell);
    }

    private static boolean isConnected(Set<Cell> cells) {
        Set<Cell> reached = new HashSet<>();
        Deque<Cell> frontier = new ArrayDeque<>();
        frontier.add(cells.iterator().next());
        while (!frontier.isEmpty()) {
            Cell cell = frontier.poll();
            if (reached.add(cell)) {
                cell.orthogonalNeighbours().stream().filter(cells::contains).forEach(frontier::add);
            }
        }
        return reached.size() == cells.size();
    }
}
