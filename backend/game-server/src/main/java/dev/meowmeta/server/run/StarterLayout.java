package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.HeroClass;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.server.catalog.GameCatalog;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.Supplier;
/**
 * GDD 2.1 starting backpack: {@code STARTER_BACKPACK} at (2,2), the class bag at (6,2), then each starter item at 0°
 * on the smallest (y, x) anchor whose cells are all free cells of the bag being scanned, class bag first.
 */
public final class StarterLayout {
    static final ItemCode STARTER_BACKPACK = new ItemCode("STARTER_BACKPACK");
    static final Cell STARTER_BACKPACK_ANCHOR = new Cell(2, 2);
    static final Cell CLASS_BAG_ANCHOR = new Cell(6, 2);
    public record Starter(List<PlacedBag> bags, List<PlacedItem> items) {
    }
    private StarterLayout() {
    }
    public static Starter of(GameCatalog catalog, HeroClass heroClass, Supplier<InstanceId> newId) {
        PlacedBag classBag = new PlacedBag(newId.get(), bag(catalog, heroClass.starterBag()), Rotation.R0, CLASS_BAG_ANCHOR);
        PlacedBag backpack = new PlacedBag(newId.get(), bag(catalog, STARTER_BACKPACK), Rotation.R0, STARTER_BACKPACK_ANCHOR);
        List<PlacedBag> scanOrder = List.of(classBag, backpack);
        Layout layout = Layout.of(openBags(scanOrder));
        List<PlacedItem> items = new ArrayList<>();
        for (Item item : bySizeDescending(catalog, heroClass)) {
            PlacedItem placed = firstFit(layout, scanOrder, item, newId.get());
            layout = layout.place(placed);
            items.add(placed);
        }
        return new Starter(List.of(backpack, classBag), items);
    }
    private static List<Item> bySizeDescending(GameCatalog catalog, HeroClass heroClass) {
        return heroClass.starterItems().stream()
                .map(code -> catalog.item(code).orElseThrow(() -> new IllegalStateException("starter item is not in the catalog: " + code)))
                .sorted(Comparator.comparingInt((Item item) -> item.cells().cells().size()).reversed())
                .toList();
    }
    private static PlacedItem firstFit(Layout layout, List<PlacedBag> scanOrder, Item item, InstanceId id) {
        Cell anchor = firstFreeAnchor(layout, scanOrder, item)
                .orElseThrow(() -> new IllegalStateException("starter item " + item.code() + " fits in neither starting bag"));
        return new PlacedItem(id, item, Rotation.R0, anchor);
    }
    /** GDD 2.1 scan: bag by bag in {@code scanOrder}, the smallest (y, x) anchor where the item at 0° covers only free cells of that bag. */
    static Optional<Cell> firstFreeAnchor(Layout layout, List<PlacedBag> scanOrder, Item item) {
        for (PlacedBag bag : scanOrder) {
            List<Cell> bagCells = bag.placement().cells();
            for (Cell anchor : bagCells.stream().sorted(Cell.ROW_MAJOR).toList()) {
                Placement placement = new Placement(item.cells(), Rotation.R0, anchor);
                if (bagCells.containsAll(placement.cells()) && layout.fits(placement)) {
                    return Optional.of(anchor);
                }
            }
        }
        return Optional.empty();
    }
    private static Backpack openBags(List<PlacedBag> bags) {
        Backpack backpack = Backpack.empty();
        for (PlacedBag bag : bags) {
            backpack = switch (backpack.placeBag(bag.placement())) {
                case PlacementResult.Placed placed -> placed.backpack();
                case PlacementResult.Rejected rejected -> throw new IllegalStateException(
                        "starting bag " + bag.bag().code() + " cannot open at " + bag.anchor() + ": " + rejected.violation());
            };
        }
        return backpack;
    }
    private static Bag bag(GameCatalog catalog, ItemCode code) {
        return catalog.bag(code).orElseThrow(() -> new IllegalStateException("starting bag is not in the catalog: " + code));
    }
}
