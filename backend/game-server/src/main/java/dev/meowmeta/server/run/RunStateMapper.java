package dev.meowmeta.server.run;
import dev.meowmeta.engine.battle.BuildStats;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.craft.RecipeCrafter;
import dev.meowmeta.engine.craft.RecipeLine;
import dev.meowmeta.engine.craft.StorageBox;
import dev.meowmeta.engine.craft.StoredItem;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
/** Builds the contract {@code RunState}; grid, star and recipe rules all come from battle-engine. */
@Component
public class RunStateMapper {
    private final GameCatalog catalog;
    private final RecipeCrafter crafter;
    public RunStateMapper(GameCatalog catalog) {
        this.catalog = catalog;
        this.crafter = new RecipeCrafter(catalog.catalog());
    }
    public RunState toState(RunSnapshot snapshot) {
        Run run = snapshot.run();
        List<PlacedBag> bags = new ArrayList<>();
        List<PlacedItem> items = new ArrayList<>();
        List<OwnedPiece> stored = new ArrayList<>();
        for (OwnedPiece piece : snapshot.inventory()) {
            switch (piece.location()) {
                case OwnedPiece.Location.Grid grid -> {
                    switch (piece.kind()) {
                        case BAG -> bags.add(new PlacedBag(piece.id(), bag(piece.code()), grid.rotation(), grid.anchor()));
                        case ITEM -> items.add(new PlacedItem(piece.id(), item(piece.code()), grid.rotation(), grid.anchor()));
                    }
                }
                case OwnedPiece.Location.Storage storage -> stored.add(piece);
            }
        }
        Loadout loadout = Loadout.of(run.classCode(), run.round().heroMaxHp(), bags, items);
        List<RecipeLine> lines = crafter.craft(loadout.layout(), storageBox(stored), Set.of(), previewIds()).lines();
        BuildStats stats = BuildStats.of(catalog.catalog().rules(), loadout);
        return new RunState(
                run.runId().toString(),
                run.classCode().name(),
                run.round().value(),
                run.hearts(),
                run.trophies(),
                run.gold(),
                run.status().name(),
                run.phase().name(),
                new RunState.Backpack(
                        bags.stream().map(RunStateMapper::bagPlacement).toList(),
                        items.stream().map(RunStateMapper::itemPlacement).toList(),
                        stored.stream().map(piece -> new RunState.StoredItem(piece.id().value(), piece.code().value())).toList(),
                        lines.stream().map(RunStateMapper::recipeLink).toList()),
                new RunState.ShopState(snapshot.shop().stream().map(RunStateMapper::shopSlot).toList(), ShopRoller.ROLL_COST),
                new RunState.BuildStats(stats.dpsMilli(), stats.staminaUseMilliPerSec(), stats.staminaRegenMilliPerSec()));
    }
    private StorageBox storageBox(List<OwnedPiece> stored) {
        return new StorageBox(stored.stream().map(piece -> switch (piece.kind()) {
            case ITEM -> new StoredItem(piece.id(), item(piece.code()));
            case BAG -> throw new IllegalStateException(
                    "engine StorageBox holds items only; a stored bag " + piece.id() + " needs StorageBox support first");
        }).toList());
    }
    private Item item(ItemCode code) {
        return catalog.item(code).orElseThrow(() -> new IllegalStateException("stored item code is not in the catalog: " + code));
    }
    private Bag bag(ItemCode code) {
        return catalog.bag(code).orElseThrow(() -> new IllegalStateException("stored bag code is not in the catalog: " + code));
    }
    private static Supplier<InstanceId> previewIds() {
        AtomicInteger next = new AtomicInteger();
        return () -> new InstanceId("craftpreview" + next.getAndIncrement());
    }
    private static RunState.BagPlacement bagPlacement(PlacedBag bag) {
        return new RunState.BagPlacement(bag.id().value(), bag.bag().code().value(), point(bag.anchor()), bag.rotation().degrees());
    }
    private static RunState.ItemPlacement itemPlacement(PlacedItem item) {
        return new RunState.ItemPlacement(item.id().value(), item.code().value(), point(item.anchor()), item.rotation().degrees());
    }
    private static RunState.RecipeLink recipeLink(RecipeLine line) {
        return new RunState.RecipeLink(line.recipe().value(), line.pair().primary().value(), line.pair().secondary().value(),
                line.color().name(), line.locked());
    }
    private static RunState.ShopSlot shopSlot(ShopSlot slot) {
        return new RunState.ShopSlot(slot.slotIndex(), slot.offer()
                .map(offer -> new RunState.ShopOffer(offer.itemCode().value(), offer.rarity().name(), offer.price(), offer.onSale()))
                .orElse(null), slot.reserved());
    }
    private static RunState.GridPoint point(Cell cell) {
        return new RunState.GridPoint(cell.x(), cell.y());
    }
}
