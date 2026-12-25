package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.PlacementViolation;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

/** A backpack whose items carry their instance id and catalog item. Immutable; every item sits on a valid placement. */
public final class Layout {
    public static final Comparator<PlacedItem> BY_ANCHOR = Comparator.comparing(PlacedItem::anchor, Cell.ROW_MAJOR);

    private final Backpack backpack;
    private final List<PlacedItem> items;
    private final Map<Cell, PlacedItem> occupants;

    private Layout(Backpack backpack, List<PlacedItem> items) {
        this.backpack = backpack;
        this.items = items;
        this.occupants = new HashMap<>();
        items.forEach(item -> item.placement().cells().forEach(cell -> occupants.put(cell, item)));
    }

    public static Layout of(Backpack bags) {
        if (!bags.items().isEmpty()) {
            throw new IllegalArgumentException("a layout starts from bags only; place items through Layout.place");
        }
        return new Layout(bags, List.of());
    }

    public boolean fits(Placement placement) {
        return backpack.placeItem(placement) instanceof PlacementResult.Placed;
    }

    public Layout place(PlacedItem item) {
        requireNotPlaced(item);
        return switch (backpack.placeItem(item.placement())) {
            case PlacementResult.Placed placed -> new Layout(placed.backpack(), Stream.concat(items.stream(), Stream.of(item)).toList());
            case PlacementResult.Rejected rejected -> throw new IllegalArgumentException(
                    "cannot place " + item.id() + " at " + item.anchor() + ": " + rejected.violation());
        };
    }

    /** STATECHART 2: covering exactly one item swaps it out; covering two or more is {@link PlacementViolation#OVERLAP}. */
    public DropResult drop(PlacedItem item) {
        return switch (backpack.placeItem(item.placement())) {
            case PlacementResult.Placed placed -> new DropResult.Placed(place(item));
            case PlacementResult.Rejected rejected when rejected.violation() == PlacementViolation.OVERLAP -> swapOrReject(item);
            case PlacementResult.Rejected rejected -> new DropResult.Rejected(rejected.violation());
        };
    }

    public Layout remove(PlacedItem item) {
        return new Layout(backpack.removeItem(item.placement()), items.stream().filter(placed -> !placed.equals(item)).toList());
    }

    private DropResult swapOrReject(PlacedItem item) {
        requireNotPlaced(item);
        List<PlacedItem> covered = item.placement().cells().stream().flatMap(cell -> occupant(cell).stream()).distinct().toList();
        if (covered.size() != 1) {
            return new DropResult.Rejected(PlacementViolation.OVERLAP);
        }
        PlacedItem displaced = covered.getFirst();
        return new DropResult.Swapped(remove(displaced).place(item), displaced);
    }

    private void requireNotPlaced(PlacedItem item) {
        if (items.stream().anyMatch(placed -> placed.id().equals(item.id()))) {
            throw new IllegalArgumentException("instance " + item.id() + " is already placed");
        }
    }

    public Backpack backpack() {
        return backpack;
    }

    public List<PlacedItem> items() {
        return items;
    }

    public Optional<PlacedItem> occupant(Cell cell) {
        return Optional.ofNullable(occupants.get(cell));
    }

    /** Distinct items sharing at least one orthogonal edge with {@code item}, in anchor {@code (y, x)} order. */
    public List<PlacedItem> neighbours(PlacedItem item) {
        return item.placement().cells().stream()
                .flatMap(cell -> cell.orthogonalNeighbours().stream())
                .flatMap(cell -> occupant(cell).stream())
                .filter(neighbour -> !neighbour.equals(item))
                .distinct()
                .sorted(BY_ANCHOR)
                .toList();
    }
}
