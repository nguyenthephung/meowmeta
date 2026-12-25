package dev.meowmeta.server.battle;
import dev.meowmeta.engine.craft.CraftOutcome;
import dev.meowmeta.engine.craft.LineColor;
import dev.meowmeta.engine.craft.RecipeCrafter;
import dev.meowmeta.engine.craft.RecipeLine;
import dev.meowmeta.engine.craft.StoredEntry;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.RunInventory;
import dev.meowmeta.server.run.RunSnapshot;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;
/** STATECHART 4: battle-engine's D2 crafter on the run's grid, Storage Box and locks, written back to the run's pieces. */
@Component
class PostBattleCraft {
    record Crafted(RunSnapshot snapshot, List<BattleReplay.CraftResult> results) {
        Crafted {
            results = List.copyOf(results);
        }
    }
    private enum PlacedIn {
        GRID, STORAGE
    }
    private final GameCatalog catalog;
    private final RecipeCrafter crafter;
    PostBattleCraft(GameCatalog catalog) {
        this.catalog = catalog;
        this.crafter = new RecipeCrafter(catalog.catalog());
    }
    Crafted craft(RunSnapshot snapshot) {
        RunInventory inventory = new RunInventory(catalog, snapshot.inventory());
        List<InstanceId> minted = new ArrayList<>();
        CraftOutcome outcome = crafter.craft(inventory.layout(), inventory.storage(), snapshot.locks(), () -> {
            InstanceId id = OwnedPiece.newInstanceId();
            minted.add(id);
            return id;
        });
        List<RecipeLine> crafted = outcome.lines().stream().filter(line -> line.color() == LineColor.GOLD).toList();
        Set<InstanceId> consumed = new HashSet<>();
        crafted.forEach(line -> {
            consumed.add(line.pair().primary());
            consumed.add(line.pair().secondary());
        });
        List<OwnedPiece> pieces = new ArrayList<>(snapshot.inventory().stream().filter(piece -> !consumed.contains(piece.id())).toList());
        List<BattleReplay.CraftResult> results = new ArrayList<>();
        for (int index = 0; index < crafted.size(); index++) {
            OwnedPiece result = resultPiece(outcome, minted.get(index));
            pieces.add(result);
            PlacedIn placedIn = result.location() instanceof OwnedPiece.Location.Grid ? PlacedIn.GRID : PlacedIn.STORAGE;
            results.add(new BattleReplay.CraftResult(crafted.get(index).recipe().value(), result.id().value(), result.code().value(),
                    placedIn.name()));
        }
        return new Crafted(snapshot.withInventory(pieces), results);
    }
    private static OwnedPiece resultPiece(CraftOutcome outcome, InstanceId id) {
        Optional<PlacedItem> inGrid = outcome.layout().items().stream().filter(item -> item.id().equals(id)).findFirst();
        if (inGrid.isPresent()) {
            PlacedItem item = inGrid.get();
            return new OwnedPiece(id, OwnedPiece.Kind.ITEM, item.code(), new OwnedPiece.Location.Grid(item.anchor(), item.rotation()));
        }
        StoredEntry stored = outcome.storage().entries().stream().filter(entry -> entry.id().equals(id)).findFirst()
                .orElseThrow(() -> new IllegalStateException("crafted instance " + id + " is in neither the grid nor the Storage Box"));
        return new OwnedPiece(id, OwnedPiece.Kind.ITEM, stored.code(), new OwnedPiece.Location.Storage());
    }
}
