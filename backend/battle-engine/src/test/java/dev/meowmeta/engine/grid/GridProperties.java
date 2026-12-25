package dev.meowmeta.engine.grid;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.EngineLimits;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

class GridProperties {
    private static final int MAX_EXTRA_CELLS = 7;

    record ShapeWithStars(Polyomino shape, List<Cell> stars) {
    }

    @Property
    void p3_fourQuarterTurnsRestoreShapeAndStars(@ForAll("shapesWithStars") ShapeWithStars item) {
        Polyomino shape = item.shape();
        List<Cell> stars = item.stars();
        for (int turn = 0; turn < 4; turn++) {
            Polyomino before = shape;
            stars = stars.stream().map(star -> Rotation.R90.carry(before, star)).toList();
            shape = Rotation.R90.apply(shape);
        }

        assertThat(shape).isEqualTo(item.shape());
        assertThat(stars).isEqualTo(item.stars());
    }

    @Property
    void p3_eachRotationKeepsSizeAnchorAndStarsOffOwnCells(
            @ForAll("shapesWithStars") ShapeWithStars item, @ForAll Rotation rotation) {
        Polyomino rotated = rotation.apply(item.shape());
        List<Cell> rotatedStars = item.stars().stream().map(star -> rotation.carry(item.shape(), star)).toList();

        assertThat(rotated.cells()).hasSameSizeAs(item.shape().cells());
        assertThat(rotated.anchor()).isEqualTo(rotated.cells().stream().min(Cell.ROW_MAJOR).orElseThrow());
        assertThat(rotatedStars).noneMatch(rotated::contains).doesNotHaveDuplicates();
    }

    @Property
    void p3_acceptedPlacementsStayInsideOpenCellsWithoutOverlap(
            @ForAll("bagLayouts") List<Placement> bags, @ForAll("itemAttempts") List<Placement> attempts) {
        Backpack backpack = Backpack.empty();
        for (Placement bag : bags) {
            Optional<PlacementViolation> expected = expectedBagViolation(backpack, bag);
            backpack = apply(backpack, backpack.placeBag(bag), expected);
        }
        for (Placement item : attempts) {
            Optional<PlacementViolation> expected = expectedItemViolation(backpack, item);
            backpack = apply(backpack, backpack.placeItem(item), expected);
        }

        Set<Cell> openCells = new HashSet<>();
        backpack.bags().forEach(bag -> openCells.addAll(bag.cells()));
        assertThat(openCells).allMatch(Backpack::isOnGrid).hasSize(backpack.bags().stream().mapToInt(bag -> bag.cells().size()).sum());
        Set<Cell> occupied = new HashSet<>();
        for (Placement item : backpack.items()) {
            assertThat(item.cells()).allMatch(openCells::contains);
            assertThat(item.cells()).allMatch(occupied::add);
        }
    }

    @Provide
    Arbitrary<ShapeWithStars> shapesWithStars() {
        return shapes().flatMap(shape -> Combinators
                .combine(Arbitraries.integers().between(-3, 4), Arbitraries.integers().between(-3, 4))
                .as(Cell::new)
                .filter(star -> !shape.contains(star))
                .list().ofMaxSize(8).uniqueElements()
                .map(stars -> new ShapeWithStars(shape, stars)));
    }

    @Provide
    Arbitrary<List<Placement>> bagLayouts() {
        return placements(0, 8, 0, 6).list().ofMaxSize(6);
    }

    @Provide
    Arbitrary<List<Placement>> itemAttempts() {
        return placements(-1, 9, -1, 7).list().ofMaxSize(12);
    }

    private static Arbitrary<Placement> placements(int minX, int maxX, int minY, int maxY) {
        return Combinators.combine(
                        shapes(),
                        Arbitraries.of(Rotation.class),
                        Arbitraries.integers().between(minX, maxX),
                        Arbitraries.integers().between(minY, maxY))
                .as((shape, rotation, x, y) -> new Placement(shape, rotation, new Cell(x, y)));
    }

    private static Arbitrary<Polyomino> shapes() {
        return Arbitraries.integers().between(0, 4 * MAX_EXTRA_CELLS * 4).list().ofMaxSize(MAX_EXTRA_CELLS).map(GridProperties::grow);
    }

    private static Polyomino grow(List<Integer> steps) {
        List<Cell> cells = new ArrayList<>(List.of(new Cell(0, 0)));
        Set<Cell> taken = new LinkedHashSet<>(cells);
        for (int step : steps) {
            Cell from = cells.get((step / 4) % cells.size());
            Cell next = from.orthogonalNeighbours().get(step % 4);
            if (taken.add(next)) {
                cells.add(next);
            }
        }
        int minX = cells.stream().mapToInt(Cell::x).min().orElseThrow();
        int minY = cells.stream().mapToInt(Cell::y).min().orElseThrow();
        Cell shift = new Cell(minX, minY);
        return new Polyomino(cells.stream().map(cell -> cell.minus(shift)).toList());
    }

    private static Backpack apply(Backpack before, PlacementResult result, Optional<PlacementViolation> expected) {
        return switch (result) {
            case PlacementResult.Placed placed -> {
                assertThat(expected).isEmpty();
                yield placed.backpack();
            }
            case PlacementResult.Rejected rejected -> {
                assertThat(expected).contains(rejected.violation());
                yield before;
            }
        };
    }

    private static Optional<PlacementViolation> expectedBagViolation(Backpack backpack, Placement bag) {
        if (!bag.cells().stream().allMatch(Backpack::isOnGrid)) {
            return Optional.of(PlacementViolation.OUT_OF_BOUNDS);
        }
        if (bag.cells().stream().anyMatch(backpack::isOpen)) {
            return Optional.of(PlacementViolation.BAG_OVERLAP);
        }
        return Optional.empty();
    }

    private static Optional<PlacementViolation> expectedItemViolation(Backpack backpack, Placement item) {
        if (!item.cells().stream().allMatch(cell -> cell.x() >= 0 && cell.x() < EngineLimits.GRID_COLUMNS
                && cell.y() >= 0 && cell.y() < EngineLimits.GRID_ROWS)) {
            return Optional.of(PlacementViolation.OUT_OF_BOUNDS);
        }
        if (!item.cells().stream().allMatch(backpack::isOpen)) {
            return Optional.of(PlacementViolation.ON_LOCKED_CELL);
        }
        boolean overlaps = backpack.items().stream().anyMatch(placed -> placed.cells().stream().anyMatch(item.cells()::contains));
        return overlaps ? Optional.of(PlacementViolation.OVERLAP) : Optional.empty();
    }
}
