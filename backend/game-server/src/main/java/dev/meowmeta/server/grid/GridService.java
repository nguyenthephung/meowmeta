package dev.meowmeta.server.grid;

import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.api.PlaceBagRequest;
import dev.meowmeta.server.api.PlaceItemRequest;
import dev.meowmeta.server.api.RotateItemRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.api.StoreItemRequest;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunInventory;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import java.util.function.Predicate;
import org.springframework.stereotype.Service;

/** STATECHART 2 grid actions; every placement rule is answered by battle-engine through {@link RunInventory}. */
@Service
class GridService {
    private static final Predicate<OwnedPiece> ITEM = piece -> piece.kind() == OwnedPiece.Kind.ITEM;
    private static final Predicate<OwnedPiece> PLACED_ITEM = ITEM.and(piece -> piece.location() instanceof OwnedPiece.Location.Grid);
    private static final Predicate<OwnedPiece> BAG = piece -> piece.kind() == OwnedPiece.Kind.BAG;

    private final RunService runs;

    GridService(RunService runs) {
        this.runs = runs;
    }

    RunState place(RunId runId, PlaceItemRequest request) {
        return change(runId, request.id(), ITEM, "item",
                (inventory, item) -> inventory.placeItem(item, request.anchor().cell(), request.turn()));
    }

    RunState rotate(RunId runId, RotateItemRequest request) {
        return change(runId, request.id(), PLACED_ITEM, "placed item", (inventory, item) -> {
            OwnedPiece.Location.Grid grid = (OwnedPiece.Location.Grid) item.location();
            return inventory.placeItem(item, grid.anchor(), request.turn());
        });
    }

    RunState store(RunId runId, StoreItemRequest request) {
        return change(runId, request.id(), PLACED_ITEM, "placed item", RunInventory::store);
    }

    RunState placeBag(RunId runId, PlaceBagRequest request) {
        return change(runId, request.id(), BAG, "bag",
                (inventory, bag) -> inventory.placeBag(bag, request.anchor().cell(), request.turn()));
    }

    private interface Change {
        RunInventory apply(RunInventory inventory, OwnedPiece piece);
    }

    private RunState change(RunId runId, InstanceId id, Predicate<OwnedPiece> accepted, String noun, Change change) {
        return runs.mutate(runId, snapshot -> {
            RunInventory inventory = runs.inventory(snapshot);
            OwnedPiece piece = inventory.find(id)
                    .filter(accepted)
                    .orElseThrow(() -> new ApiProblem(ErrorCode.NOT_FOUND, "run " + runId + " has no " + noun + " " + id));
            return snapshot.withInventory(change.apply(inventory, piece).pieces());
        });
    }
}
