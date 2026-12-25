package dev.meowmeta.server.api;

import dev.meowmeta.server.shop.ShopRoller;

/** {@code ShopSlotIndex} in {@code docs/API_CONTRACT.yaml}: 0 to 4. */
final class ShopSlotIndex {
    private ShopSlotIndex() {
    }

    static void require(Integer slotIndex) {
        if (slotIndex == null || slotIndex < 0 || slotIndex >= ShopRoller.SLOT_COUNT) {
            throw new IllegalArgumentException("slotIndex must be 0.." + (ShopRoller.SLOT_COUNT - 1) + ": " + slotIndex);
        }
    }
}
