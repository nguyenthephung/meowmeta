package dev.meowmeta.server.run;

import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.craft.StorageBox;
import dev.meowmeta.engine.craft.StoredBag;
import dev.meowmeta.engine.craft.StoredEntry;
import dev.meowmeta.engine.craft.StoredItem;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.PlacementViolation;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.DropResult;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * A run's owned bags and items as battle-engine models. Placement, overlap, auto-swap and Bag Mode rules come from the
 * engine; a rejected change throws {@link ApiProblem} and leaves this inventory as it was.
 */
public final class RunInventory {
    private static final OwnedPiece.Location STORAGE = new OwnedPiece.Location.Storage();

    private final GameCatalog catalog;
    private final List<OwnedPiece> pieces;

    public RunInventory(GameCatalog catalog, List<OwnedPiece> pieces) {
        this.catalog = catalog;
        this.pieces = List.copyOf(pieces);
    }
    /** The grid as a battle-engine loadout of a hero at the round's Max HP; the Storage Box is not part of it. */
    public Loadout loadout(ClassCode classCode, Round round) {
        return Loadout.of(classCode, round.heroMaxHp(catalog.catalog().rules().heroHp()), gridBags(), gridItems());
    }

    public List<OwnedPiece> pieces() {
        return pieces;
    }

    public Optional<OwnedPiece> find(InstanceId id) {
        return pieces.stream().filter(piece -> piece.id().equals(id)).findFirst();
    }

    public List<PlacedBag> gridBags() {
        List<PlacedBag> bags = new ArrayList<>();
        for (OwnedPiece piece : pieces) {
            if (piece.kind() == OwnedPiece.Kind.BAG && piece.location() instanceof OwnedPiece.Location.Grid grid) {
                bags.add(new PlacedBag(piece.id(), bag(piece.code()), grid.rotation(), grid.anchor()));
            }
        }
        return bags;
    }

    public List<PlacedItem> gridItems() {
        List<PlacedItem> items = new ArrayList<>();
        for (OwnedPiece piece : pieces) {
            if (piece.kind() == OwnedPiece.Kind.ITEM && piece.location() instanceof OwnedPiece.Location.Grid grid) {
                items.add(new PlacedItem(piece.id(), item(piece.code()), grid.rotation(), grid.anchor()));
            }
        }
        return items;
    }

    public StorageBox storage() {
        return new StorageBox(pieces.stream()
                .filter(piece -> piece.location() instanceof OwnedPiece.Location.Storage)
                .<StoredEntry>map(piece -> switch (piece.kind()) {
                    case ITEM -> new StoredItem(piece.id(), item(piece.code()));
                    case BAG -> new StoredBag(piece.id(), bag(piece.code()));
                })
                .toList());
    }

    /** STATECHART 2 drop of an item held from the grid, the Storage Box or the shop; the one item it covers goes to the Storage Box. */
    public RunInventory placeItem(OwnedPiece held, Cell anchor, Rotation rotation) {
        requireKind(held, OwnedPiece.Kind.ITEM);
        OwnedPiece.Location target = new OwnedPiece.Location.Grid(anchor, rotation);
        PlacedItem placed = new PlacedItem(held.id(), item(held.code()), rotation, anchor);
        RunInventory changed = switch (layoutWithout(held.id()).drop(placed)) {
            case DropResult.Placed ignored -> moved(held, target);
            case DropResult.Swapped swapped -> moved(held, target).moved(find(swapped.displaced().id()).orElseThrow(), STORAGE);
            case DropResult.Rejected rejected -> throw rejection(rejected.violation(), held, anchor);
        };
        return changed.requireStorageWithinCapacity();
    }

    /** D3 Bag Mode: an empty movable bag, from the grid, the Storage Box or the shop, opens its cells at {@code anchor}. */
    public RunInventory placeBag(OwnedPiece held, Cell anchor, Rotation rotation) {
        requireKind(held, OwnedPiece.Kind.BAG);
        Bag bag = bag(held.code());
        if (!bag.movable()) {
            throw new ApiProblem(ErrorCode.NOT_MOVABLE, "bag " + held.id() + " (" + bag.code() + ") is not movable");
        }
        Backpack backpack = layout().backpack();
        Placement to = new Placement(bag.cells(), rotation, anchor);
        PlacementResult result = switch (held.location()) {
            case OwnedPiece.Location.Grid from -> backpack.moveBag(new Placement(bag.cells(), from.rotation(), from.anchor()), to);
            case OwnedPiece.Location.Storage stored -> backpack.placeBag(to);
        };
        return switch (result) {
            case PlacementResult.Placed placed -> moved(held, new OwnedPiece.Location.Grid(anchor, rotation)).requireStorageWithinCapacity();
            case PlacementResult.Rejected rejected -> throw rejection(rejected.violation(), held, anchor);
        };
    }

    /**
     * GDD 2.1 "Đặt Relic": a new relic at 0° on the first free anchor of the class bag, then of {@code STARTER_BACKPACK}, else in
     * the Storage Box below its capacity, else no relic at all; nothing the run owns moves.
     */
    public RunInventory withRelic(ItemCode relic, ItemCode classBag, InstanceId id) {
        List<PlacedBag> scanOrder = List.of(gridBag(classBag), gridBag(StarterLayout.STARTER_BACKPACK));
        OwnedPiece piece = new OwnedPiece(id, OwnedPiece.Kind.ITEM, relic, STORAGE);
        Optional<Cell> anchor = StarterLayout.firstFreeAnchor(layout(), scanOrder, item(relic));
        if (anchor.isPresent()) {
            return moved(piece, new OwnedPiece.Location.Grid(anchor.get(), Rotation.R0));
        }
        return storedCount() < StorageBox.CAPACITY ? moved(piece, STORAGE) : this;
    }
    /** Puts a new piece or a grid item into the Storage Box (GDD 2.1). */
    public RunInventory store(OwnedPiece piece) {
        boolean gridBag = piece.kind() == OwnedPiece.Kind.BAG && piece.location() instanceof OwnedPiece.Location.Grid;
        if (gridBag) {
            throw new IllegalArgumentException("a grid bag leaves the grid only by being sold: " + piece.id());
        }
        return moved(piece, STORAGE).requireStorageWithinCapacity();
    }

    /** Takes a piece out of the run; a grid bag must hold no item (GDD 1.2). */
    public RunInventory remove(OwnedPiece piece) {
        if (piece.kind() == OwnedPiece.Kind.BAG && piece.location() instanceof OwnedPiece.Location.Grid grid) {
            Placement placement = new Placement(bag(piece.code()).cells(), grid.rotation(), grid.anchor());
            if (layout().backpack().removeBag(placement) instanceof PlacementResult.Rejected rejected) {
                throw rejection(rejected.violation(), piece, grid.anchor());
            }
        }
        return new RunInventory(catalog, pieces.stream().filter(owned -> !owned.id().equals(piece.id())).toList());
    }

    public Layout layout() {
        return layoutWithout(null);
    }

    private Layout layoutWithout(InstanceId excluded) {
        Backpack backpack = Backpack.empty();
        for (PlacedBag bag : gridBags()) {
            if (bag.id().equals(excluded)) {
                continue;
            }
            backpack = switch (backpack.placeBag(bag.placement())) {
                case PlacementResult.Placed placed -> placed.backpack();
                case PlacementResult.Rejected rejected -> throw new IllegalStateException(
                        "stored bag " + bag.id() + " cannot open at " + bag.anchor() + ": " + rejected.violation());
            };
        }
        Layout layout = Layout.of(backpack);
        for (PlacedItem item : gridItems()) {
            if (!item.id().equals(excluded)) {
                layout = layout.place(item);
            }
        }
        return layout;
    }

    private RunInventory moved(OwnedPiece piece, OwnedPiece.Location location) {
        OwnedPiece changed = new OwnedPiece(piece.id(), piece.kind(), piece.code(), location);
        List<OwnedPiece> next = new ArrayList<>(pieces);
        int index = next.indexOf(find(piece.id()).orElse(null));
        if (index < 0) {
            next.add(changed);
        } else {
            next.set(index, changed);
        }
        return new RunInventory(catalog, next);
    }

    /** GDD 2.1: only a change that would leave 13 or more Storage Box entries is rejected. */
    private RunInventory requireStorageWithinCapacity() {
        long stored = storedCount();
        if (stored > StorageBox.CAPACITY) {
            throw new ApiProblem(ErrorCode.STORAGE_FULL,
                    "the Storage Box would hold " + stored + " entries; it holds at most " + StorageBox.CAPACITY);
        }
        return this;
    }

    private long storedCount() {
        return pieces.stream().filter(piece -> piece.location() instanceof OwnedPiece.Location.Storage).count();
    }
    private PlacedBag gridBag(ItemCode code) {
        return gridBags().stream()
                .filter(bag -> bag.bag().code().equals(code))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("starting bag " + code + " is not in the grid; it is neither sellable nor storable"));
    }
    private static ApiProblem rejection(PlacementViolation violation, OwnedPiece piece, Cell anchor) {
        ErrorCode code = switch (violation) {
            case OUT_OF_BOUNDS -> ErrorCode.PLACEMENT_OUT_OF_BOUNDS;
            case ON_LOCKED_CELL -> ErrorCode.PLACEMENT_ON_LOCKED_CELL;
            case OVERLAP -> ErrorCode.PLACEMENT_OVERLAPS_MULTIPLE;
            case BAG_OVERLAP -> ErrorCode.PLACEMENT_OVERLAPS_BAG;
            case BAG_NOT_EMPTY -> ErrorCode.BAG_NOT_EMPTY;
        };
        return new ApiProblem(code, piece.code() + " " + piece.id() + " at (" + anchor.x() + "," + anchor.y() + "): " + violation);
    }

    private static void requireKind(OwnedPiece piece, OwnedPiece.Kind kind) {
        if (piece.kind() != kind) {
            throw new IllegalArgumentException("expected a " + kind + " but " + piece.id() + " is a " + piece.kind());
        }
    }

    private Item item(ItemCode code) {
        return catalog.item(code).orElseThrow(() -> new IllegalStateException("owned item code is not in the catalog: " + code));
    }

    private Bag bag(ItemCode code) {
        return catalog.bag(code).orElseThrow(() -> new IllegalStateException("owned bag code is not in the catalog: " + code));
    }
}
