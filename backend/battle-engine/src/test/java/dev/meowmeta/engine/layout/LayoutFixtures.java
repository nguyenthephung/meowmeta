package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.CatalogLoader;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.Polyomino;
import dev.meowmeta.engine.grid.Rotation;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

public final class LayoutFixtures {
    public static final Catalog MVP = CatalogLoader.load(
            Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("catalog"));

    private LayoutFixtures() {
    }

    public static Item item(String code) {
        return MVP.items().stream().filter(item -> item.code().value().equals(code)).findFirst().orElseThrow();
    }

    public static Bag bag(String code) {
        return MVP.bags().stream().filter(bag -> bag.code().value().equals(code)).findFirst().orElseThrow();
    }
    public static Polyomino rectangle(int width, int height) {
        List<Cell> cells = new ArrayList<>();
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                cells.add(new Cell(x, y));
            }
        }
        return new Polyomino(cells);
    }

    public static Backpack openRectangle(int x, int y, int width, int height) {
        PlacementResult result = Backpack.empty().placeBag(new Placement(rectangle(width, height), Rotation.R0, new Cell(x, y)));
        return ((PlacementResult.Placed) result).backpack();
    }

    public static Backpack fullGrid() {
        return openRectangle(0, 0, EngineLimits.GRID_COLUMNS, EngineLimits.GRID_ROWS);
    }

    public static PlacedItem placed(String id, String code, int x, int y) {
        return placed(id, code, Rotation.R0, x, y);
    }

    public static PlacedItem placed(String id, String code, Rotation rotation, int x, int y) {
        return new PlacedItem(new InstanceId(id), item(code), rotation, new Cell(x, y));
    }

    public static Layout layout(Backpack bags, PlacedItem... items) {
        Layout layout = Layout.of(bags);
        for (PlacedItem item : items) {
            layout = layout.place(item);
        }
        return layout;
    }
}
