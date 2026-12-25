package dev.meowmeta.engine.grid;

import dev.meowmeta.engine.EngineLimits;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

/**
 * The 7 rows x 9 columns grid (D3). Bags open cells; items sit only on open cells without overlapping.
 * Instances are immutable and only reachable through valid placements.
 */
public final class Backpack {
    private static final Backpack EMPTY = new Backpack(List.of(), List.of());

    private final List<Placement> bags;
    private final List<Placement> items;
    private final Set<Cell> openCells;
    private final Set<Cell> occupiedCells;

    private Backpack(List<Placement> bags, List<Placement> items) {
        this.bags = bags;
        this.items = items;
        this.openCells = cellsOf(bags);
        this.occupiedCells = cellsOf(items);
    }

    public static Backpack empty() {
        return EMPTY;
    }

    public static boolean isOnGrid(Cell cell) {
        return cell.x() >= 0 && cell.x() < EngineLimits.GRID_COLUMNS && cell.y() >= 0 && cell.y() < EngineLimits.GRID_ROWS;
    }

    public PlacementResult placeBag(Placement bag) {
        List<Cell> cells = bag.cells();
        if (!cells.stream().allMatch(Backpack::isOnGrid)) {
            return new PlacementResult.Rejected(PlacementViolation.OUT_OF_BOUNDS);
        }
        if (cells.stream().anyMatch(openCells::contains)) {
            return new PlacementResult.Rejected(PlacementViolation.BAG_OVERLAP);
        }
        return new PlacementResult.Placed(new Backpack(append(bags, bag), items));
    }

    public PlacementResult placeItem(Placement item) {
        List<Cell> cells = item.cells();
        if (!cells.stream().allMatch(Backpack::isOnGrid)) {
            return new PlacementResult.Rejected(PlacementViolation.OUT_OF_BOUNDS);
        }
        if (!openCells.containsAll(cells)) {
            return new PlacementResult.Rejected(PlacementViolation.ON_LOCKED_CELL);
        }
        if (cells.stream().anyMatch(occupiedCells::contains)) {
            return new PlacementResult.Rejected(PlacementViolation.OVERLAP);
        }
        return new PlacementResult.Placed(new Backpack(bags, append(items, item)));
    }

    public Backpack removeItem(Placement item) {
        if (!items.contains(item)) {
            throw new IllegalArgumentException("no item is placed at " + item);
        }
        return new Backpack(bags, items.stream().filter(placed -> !placed.equals(item)).toList());
    }

    /** Bag Mode (D3): only a bag with no item on any of its cells can leave the grid. */
    public PlacementResult removeBag(Placement bag) {
        if (!bags.contains(bag)) {
            throw new IllegalArgumentException("no bag is placed at " + bag);
        }
        if (bag.cells().stream().anyMatch(occupiedCells::contains)) {
            return new PlacementResult.Rejected(PlacementViolation.BAG_NOT_EMPTY);
        }
        return new PlacementResult.Placed(new Backpack(bags.stream().filter(placed -> !placed.equals(bag)).toList(), items));
    }

    /** Bag Mode (D3): lifts an empty bag, then places it at {@code to}, which may reuse cells it covered before. */
    public PlacementResult moveBag(Placement from, Placement to) {
        return switch (removeBag(from)) {
            case PlacementResult.Placed lifted -> lifted.backpack().placeBag(to);
            case PlacementResult.Rejected rejected -> rejected;
        };
    }

    public boolean isOpen(Cell cell) {
        return openCells.contains(cell);
    }

    public List<Cell> openCells() {
        return openCells.stream().sorted(Cell.ROW_MAJOR).toList();
    }

    public List<Placement> bags() {
        return bags;
    }

    public List<Placement> items() {
        return items;
    }

    private static List<Placement> append(List<Placement> placements, Placement added) {
        return Stream.concat(placements.stream(), Stream.of(added)).toList();
    }

    private static Set<Cell> cellsOf(List<Placement> placements) {
        Set<Cell> cells = new HashSet<>();
        placements.forEach(placement -> cells.addAll(placement.cells()));
        return cells;
    }
}
