package dev.meowmeta.server.shop;
import java.util.Objects;
import java.util.Optional;
/** One of the 5 shop slots; a reserved slot always holds an offer (GDD 2.5). */
public record ShopSlot(int slotIndex, Optional<ShopOffer> offer, boolean reserved) {
    public ShopSlot {
        Objects.requireNonNull(offer, "offer");
        if (slotIndex < 0 || slotIndex >= ShopRoller.SLOT_COUNT) {
            throw new IllegalArgumentException("slotIndex must be 0.." + (ShopRoller.SLOT_COUNT - 1) + ": " + slotIndex);
        }
        if (reserved && offer.isEmpty()) {
            throw new IllegalArgumentException("a reserved slot must hold an offer: " + slotIndex);
        }
    }
    public static ShopSlot offering(int slotIndex, ShopOffer offer) {
        return new ShopSlot(slotIndex, Optional.of(offer), false);
    }
    public static ShopSlot bought(int slotIndex) {
        return new ShopSlot(slotIndex, Optional.empty(), false);
    }
}
