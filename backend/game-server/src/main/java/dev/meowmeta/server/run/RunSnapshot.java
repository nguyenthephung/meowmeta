package dev.meowmeta.server.run;

import dev.meowmeta.engine.craft.IngredientPair;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Everything stored for one run; inventory keeps acquisition order, shop keeps slot order. */
public record RunSnapshot(Run run, List<OwnedPiece> inventory, List<ShopSlot> shop, Set<IngredientPair> locks) {
    public RunSnapshot {
        inventory = List.copyOf(inventory);
        shop = List.copyOf(shop);
        locks = Set.copyOf(locks);
        if (shop.size() != ShopRoller.SLOT_COUNT) {
            throw new IllegalArgumentException("a run has exactly " + ShopRoller.SLOT_COUNT + " shop slots: " + shop.size());
        }
        for (int index = 0; index < shop.size(); index++) {
            if (shop.get(index).slotIndex() != index) {
                throw new IllegalArgumentException("shop slots must be in slotIndex order: " + shop);
            }
        }
        Set<InstanceId> owned = owned(inventory);
        for (IngredientPair lock : locks) {
            if (!owned.contains(lock.primary()) || !owned.contains(lock.secondary())) {
                throw new IllegalArgumentException("a crafting lock names an instance the run does not own: " + lock);
            }
        }
    }

    public RunSnapshot with(Run changedRun) {
        return new RunSnapshot(changedRun, inventory, shop, locks);
    }

    /** A lock goes with either of its instances, as {@code ON DELETE CASCADE} does in {@code run_crafting_locks}. */
    public RunSnapshot withInventory(List<OwnedPiece> changedInventory) {
        Set<InstanceId> owned = owned(changedInventory);
        Set<IngredientPair> kept = locks.stream()
                .filter(lock -> owned.contains(lock.primary()) && owned.contains(lock.secondary()))
                .collect(Collectors.toSet());
        return new RunSnapshot(run, changedInventory, shop, kept);
    }

    public RunSnapshot withShop(List<ShopSlot> changedShop) {
        return new RunSnapshot(run, inventory, changedShop, locks);
    }

    public RunSnapshot withLocks(Set<IngredientPair> changedLocks) {
        return new RunSnapshot(run, inventory, shop, changedLocks);
    }

    private static Set<InstanceId> owned(List<OwnedPiece> inventory) {
        return inventory.stream().map(OwnedPiece::id).collect(Collectors.toSet());
    }
}
