package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import java.util.List;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;

public final class LayoutArbitraries {
    public record Attempt(Item item, Rotation rotation, Cell anchor) {
    }

    private LayoutArbitraries() {
    }

    public static Arbitrary<Layout> layouts(List<Item> pool, int maxAttempts) {
        return layouts(openAreas(), pool, maxAttempts, new Cell(EngineLimits.GRID_COLUMNS - 1, EngineLimits.GRID_ROWS - 1));
    }

    public static Arbitrary<Layout> layouts(Arbitrary<Backpack> bags, List<Item> pool, int maxAttempts, Cell maxAnchor) {
        return Combinators.combine(bags, attempts(pool, maxAnchor).list().ofMinSize(maxAttempts / 2).ofMaxSize(maxAttempts)).as(LayoutArbitraries::build);
    }

    public static Layout build(Backpack bags, List<Attempt> attempts) {
        Layout layout = Layout.of(bags);
        for (Attempt attempt : attempts) {
            PlacedItem candidate = new PlacedItem(
                    new InstanceId("item%04d".formatted(layout.items().size())), attempt.item(), attempt.rotation(), attempt.anchor());
            if (layout.fits(candidate.placement())) {
                layout = layout.place(candidate);
            }
        }
        return layout;
    }

    public static Arbitrary<Backpack> openAreas() {
        return Combinators.combine(
                        Arbitraries.integers().between(0, 3),
                        Arbitraries.integers().between(0, 3),
                        Arbitraries.integers().between(3, EngineLimits.GRID_COLUMNS),
                        Arbitraries.integers().between(3, EngineLimits.GRID_ROWS))
                .as((x, y, width, height) -> LayoutFixtures.openRectangle(
                        x, y, Math.min(width, EngineLimits.GRID_COLUMNS - x), Math.min(height, EngineLimits.GRID_ROWS - y)));
    }

    private static Arbitrary<Attempt> attempts(List<Item> pool, Cell maxAnchor) {
        return Combinators.combine(
                        Arbitraries.of(pool),
                        Arbitraries.of(Rotation.class),
                        Arbitraries.integers().between(0, maxAnchor.x()),
                        Arbitraries.integers().between(0, maxAnchor.y()))
                .as((item, rotation, x, y) -> new Attempt(item, rotation, new Cell(x, y)));
    }
}
