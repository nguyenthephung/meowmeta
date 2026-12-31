package dev.meowmeta.server.shop;

import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.api.BuyRequest;
import dev.meowmeta.server.api.ReserveRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.api.SellRequest;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunInventory;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.run.RunSnapshot;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

/** GDD 1.2 and 2.5 shop actions: buy, sell, roll and reserve. */
@Service
class ShopService {
    /** GDD 2.5: bags declare no {@code sellRefundPermille}, so they refund the 500 permille default. */
    private static final Permille BAG_SELL_REFUND = new Permille(500);
    private static final int PERMILLE = 1_000;

    private final GameCatalog catalog;
    private final ShopRoller roller;
    private final RunService runs;

    ShopService(GameCatalog catalog, ShopRoller roller, RunService runs) {
        this.catalog = catalog;
        this.roller = roller;
        this.runs = runs;
    }

    RunState buy(RunId runId, BuyRequest request) {
        return runs.mutate(runId, snapshot -> {
            int slotIndex = request.slotIndex();
            ShopOffer offer = snapshot.shop().get(slotIndex).offer()
                    .orElseThrow(() -> new ApiProblem(ErrorCode.SHOP_SLOT_EMPTY, "shop slot " + slotIndex + " has no offer"));
            Run run = snapshot.run();
            requireGold(run, offer.price(), "buy " + offer.itemCode());
            OwnedPiece bought = new OwnedPiece(OwnedPiece.newInstanceId(), kindOf(offer), offer.itemCode(), new OwnedPiece.Location.Storage());
            RunInventory inventory = runs.inventory(snapshot);
            RunInventory after = switch (request.destination()) {
                case BuyRequest.Destination.Grid grid -> switch (bought.kind()) {
                    case ITEM -> inventory.placeItem(bought, grid.anchor().cell(), grid.turn());
                    case BAG -> inventory.placeBag(bought, grid.anchor().cell(), grid.turn());
                };
                case BuyRequest.Destination.Storage storage -> inventory.store(bought);
            };
            return snapshot.with(run.withGold(run.gold() - offer.price()))
                    .withInventory(after.pieces())
                    .withShop(replaced(snapshot, ShopSlot.bought(slotIndex)));
        });
    }

    RunState sell(RunId runId, SellRequest request) {
        return runs.mutate(runId, snapshot -> {
            RunInventory inventory = runs.inventory(snapshot);
            OwnedPiece piece = inventory.find(request.id())
                    .orElseThrow(() -> new ApiProblem(ErrorCode.NOT_FOUND, "run " + runId + " owns no instance " + request.id()));
            int refund = refund(piece);
            RunInventory after = inventory.remove(piece);
            Run run = snapshot.run();
            return snapshot.with(run.withGold(run.gold() + refund)).withInventory(after.pieces());
        });
    }

    RunState roll(RunId runId) {
        return runs.mutate(runId, snapshot -> {
            Run run = snapshot.run();
            EconomyRule economy = catalog.catalog().rules().economy();
            requireGold(run, run.rollPrice(economy), "roll the shop");
            Run afterRoll = run.afterRoll(economy);
            Permille onSaleBonus = ShopGoldEffects.onSaleBonus(runs.inventory(snapshot).loadout(run.classCode(), run.round()));
            List<ShopSlot> rolled = roller.roll(run.classCode(), run.round(), run.seed(), afterRoll.shopRolls(), snapshot.shop(), onSaleBonus);
            return snapshot.with(afterRoll).withShop(rolled);
        });
    }

    RunState reserve(RunId runId, ReserveRequest request) {
        return runs.mutate(runId, snapshot -> {
            ShopSlot slot = snapshot.shop().get(request.slotIndex());
            if (request.reserved() && slot.offer().isEmpty()) {
                throw new ApiProblem(ErrorCode.SHOP_SLOT_EMPTY, "shop slot " + slot.slotIndex() + " has no offer to reserve");
            }
            return snapshot.withShop(replaced(snapshot, new ShopSlot(slot.slotIndex(), slot.offer(), request.reserved())));
        });
    }

    /** GDD 2.5: {@code floor(price x sellRefundPermille / 1000)} on the catalog price, whatever was paid. */
    private int refund(OwnedPiece piece) {
        return switch (piece.kind()) {
            case ITEM -> {
                Item item = catalog.item(piece.code()).orElseThrow();
                yield item.price() * item.sellRefund().value() / PERMILLE;
            }
            case BAG -> {
                Bag bag = catalog.bag(piece.code()).orElseThrow();
                if (!bag.sellable()) {
                    throw new ApiProblem(ErrorCode.NOT_SELLABLE, "bag " + piece.id() + " (" + bag.code() + ") cannot be sold");
                }
                yield bag.price() * BAG_SELL_REFUND.value() / PERMILLE;
            }
        };
    }

    private OwnedPiece.Kind kindOf(ShopOffer offer) {
        return catalog.item(offer.itemCode()).isPresent() ? OwnedPiece.Kind.ITEM : OwnedPiece.Kind.BAG;
    }

    private static void requireGold(Run run, int price, String action) {
        if (run.gold() < price) {
            throw new ApiProblem(ErrorCode.NOT_ENOUGH_GOLD, action + " costs " + price + " gold; the run has " + run.gold());
        }
    }

    private static List<ShopSlot> replaced(RunSnapshot snapshot, ShopSlot slot) {
        List<ShopSlot> slots = new ArrayList<>(snapshot.shop());
        slots.set(slot.slotIndex(), slot);
        return slots;
    }
}
