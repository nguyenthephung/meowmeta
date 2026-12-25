package dev.meowmeta.server.run;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.util.List;
/** Everything stored for one run; inventory keeps acquisition order, shop keeps slot order. */
public record RunSnapshot(Run run, List<OwnedPiece> inventory, List<ShopSlot> shop) {
    public RunSnapshot {
        inventory = List.copyOf(inventory);
        shop = List.copyOf(shop);
        if (shop.size() != ShopRoller.SLOT_COUNT) {
            throw new IllegalArgumentException("a run has exactly " + ShopRoller.SLOT_COUNT + " shop slots: " + shop.size());
        }
        for (int index = 0; index < shop.size(); index++) {
            if (shop.get(index).slotIndex() != index) {
                throw new IllegalArgumentException("shop slots must be in slotIndex order: " + shop);
            }
        }
    }
}
