package dev.meowmeta.server.shop;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Rarity;
import java.util.Objects;
/** One offered item or bag; {@code price} is the price to pay (GDD 2.5). */
public record ShopOffer(ItemCode itemCode, Rarity rarity, int price, boolean onSale) {
    public ShopOffer {
        Objects.requireNonNull(itemCode, "itemCode");
        Objects.requireNonNull(rarity, "rarity");
        if (price < 0) {
            throw new IllegalArgumentException("price must be non-negative: " + price);
        }
    }
}
