package dev.meowmeta.server.run;
import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BuildStats;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.engine.craft.RecipeCrafter;
import dev.meowmeta.engine.craft.RecipeLine;
import dev.meowmeta.engine.craft.StorageBox;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopSlot;
import java.util.List;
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
        RunInventory inventory = new RunInventory(catalog, snapshot.inventory());
        List<PlacedBag> bags = inventory.gridBags();
        List<PlacedItem> items = inventory.gridItems();
        StorageBox storage = inventory.storage();
        Loadout loadout = inventory.loadout(run.classCode(), run.round());
        List<RecipeLine> lines = recipeLines(loadout, storage, snapshot);
        BuildStats stats = BuildStats.of(BattleRules.of(catalog.catalog()), loadout);
        return new RunState(
                run.runId().toString(),
                run.classCode().name(),
                run.subclass().map(SubclassCode::value).orElse(null),
                run.round().value(),
                run.hearts(),
                run.trophies(),
                run.gold(),
                economy(run.economy()),
                run.status().name(),
                run.phase().name(),
                run.phase() == RunPhase.SUBCLASS_SELECT ? subclassOffer(run) : null,
                new RunState.Backpack(
                        bags.stream().map(RunStateMapper::bagPlacement).toList(),
                        items.stream().map(RunStateMapper::itemPlacement).toList(),
                        storage.entries().stream().map(entry -> new RunState.StoredItem(entry.id().value(), entry.code().value())).toList(),
                        lines.stream().map(RunStateMapper::recipeLink).toList()),
                new RunState.ShopState(snapshot.shop().stream().map(RunStateMapper::shopSlot).toList(),
                        run.paidRollCost(catalog.catalog().rules().economy()),
                        run.freeRolls()),
                new RunState.BuildStats(stats.dpsMilli(), stats.staminaUseMilliPerSec(), stats.staminaRegenMilliPerSec()));
    }

    private List<String> subclassOffer(Run run) {
        return catalog.catalog().subclasses().stream()
                .filter(subclass -> subclass.classCode() == run.classCode())
                .map(subclass -> subclass.code().value())
                .toList();
    }
    /** D2 lines of the snapshot's grid with its locks, as the post-battle craft would see them now. */
    public List<RecipeLine> recipeLines(RunSnapshot snapshot) {
        RunInventory inventory = new RunInventory(catalog, snapshot.inventory());
        Loadout loadout = inventory.loadout(snapshot.run().classCode(), snapshot.run().round());
        return recipeLines(loadout, inventory.storage(), snapshot);
    }

    private List<RecipeLine> recipeLines(Loadout loadout, StorageBox storage, RunSnapshot snapshot) {
        return crafter.craft(loadout.layout(), storage, snapshot.locks(), previewIds()).lines();
    }

    private static Supplier<InstanceId> previewIds() {
        AtomicInteger next = new AtomicInteger();
        return () -> new InstanceId("craftpreview" + next.getAndIncrement());
    }
    private static RunState.Economy economy(RunEconomy economy) {
        RoundIncome income = economy.lastIncome();
        return new RunState.Economy(economy.winStreak(), economy.lossStreak(),
                new RunState.RoundIncome(income.base(), income.interest(), income.streak()));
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
