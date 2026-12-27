package dev.meowmeta.server.shop;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ClassPool;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Rarity;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunSeed;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;
/** GDD 2.4 rarity odds and 2.5 shop economy: pool, empty-bucket redistribution, seeded draws and sale prices. */
@Component
public final class ShopRoller {
    public static final int SLOT_COUNT = 5;
    public static final int ROLL_COST = 2;
    private static final int BASE_SALE_CHANCE_PERMILLE = 100;
    private static final int SALE_PRICE_PERMILLE = 500;
    private static final int PERMILLE = 1_000;
    private record Listing(ItemCode code, Rarity rarity, int price, boolean shopEligible, boolean onSaleEligible, ClassPool classPool) {
        boolean offeredTo(ClassCode classCode) {
            return shopEligible && (classPool == ClassPool.ALL || classPool.name().equals(classCode.name()));
        }
    }
    private final List<Listing> listings;
    private final Map<ItemCode, Listing> byCode;
    public ShopRoller(GameCatalog catalog) {
        this.listings = Stream.concat(
                        catalog.catalog().items().stream().map(ShopRoller::listing),
                        catalog.catalog().bags().stream().map(ShopRoller::listing))
                .toList();
        this.byCode = listings.stream().collect(Collectors.toMap(Listing::code, Function.identity()));
    }
    /** The opening roll of a round: every slot, drawn from {@code SeededRng(subSeed(1, round, 0))}. */
    public List<ShopOffer> open(ClassCode classCode, Round round, RunSeed seed, Permille onSaleBonus) {
        Draws draws = draws(classCode, round, seed, 0, onSaleBonus);
        List<ShopOffer> offers = new ArrayList<>();
        for (int slot = 0; slot < SLOT_COUNT; slot++) {
            offers.add(draws.next());
        }
        return offers;
    }

    /**
     * Reserved slots keep their offer; every other slot, in slotIndex order, draws from
     * {@code SeededRng(subSeed(1, round, seedIndex))}, where {@code seedIndex} counts the Round's free and paid rolls. {@code onSaleBonus} is the grid's GDD 2.5 {@code SHOP_ROLL} total.
     */
    public List<ShopSlot> roll(ClassCode classCode, Round round, RunSeed seed, int seedIndex, List<ShopSlot> slots, Permille onSaleBonus) {
        Draws draws = draws(classCode, round, seed, seedIndex, onSaleBonus);
        List<ShopSlot> rolled = new ArrayList<>();
        for (ShopSlot slot : slots.stream().sorted(Comparator.comparingInt(ShopSlot::slotIndex)).toList()) {
            rolled.add(slot.reserved() ? slot : ShopSlot.offering(slot.slotIndex(), draws.next()));
        }
        return rolled;
    }

    public List<ShopSlot> reopen(ClassCode classCode, Round round, RunSeed seed, List<ShopSlot> slots, Permille onSaleBonus) {
        return roll(classCode, round, seed, 0, slots, onSaleBonus);
    }
    private static final class Draws {
        private final SeededRng rng;
        private final Map<Rarity, List<Listing>> buckets;
        private final Map<Rarity, Integer> weights;
        private final int totalWeight;
        private final int saleThreshold;

        private Draws(SeededRng rng, Map<Rarity, List<Listing>> buckets, Map<Rarity, Integer> weights, Permille onSaleBonus) {
            this.rng = rng;
            this.saleThreshold = Math.min(PERMILLE, BASE_SALE_CHANCE_PERMILLE + onSaleBonus.value());
            this.buckets = buckets;
            this.weights = weights;
            this.totalWeight = weights.values().stream().mapToInt(Integer::intValue).sum();
        }

        /** GDD 2.5: three draws per slot, rarity, then entry, then On Sale; an entry that is not onSaleEligible still makes the third. */
        private ShopOffer next() {
            List<Listing> bucket = buckets.get(pickRarity(weights, rng.below(totalWeight)));
            Listing listing = bucket.get(rng.below(bucket.size()));
            boolean saleDraw = rng.below(PERMILLE) < saleThreshold;
            return offer(listing, saleDraw && listing.onSaleEligible());
        }
    }

    private Draws draws(ClassCode classCode, Round round, RunSeed seed, int seedIndex, Permille onSaleBonus) {
        Map<Rarity, List<Listing>> buckets = buckets(classCode);
        return new Draws(new SeededRng(seed.subSeed(RunSeed.Domain.SHOP, round, seedIndex)), buckets, weights(round, buckets), onSaleBonus);
    }

    /** Re-prices a stored offer from the catalog. */
    public ShopOffer offer(ItemCode code, boolean onSale) {
        Listing listing = byCode.get(code);
        if (listing == null) {
            throw new IllegalArgumentException("not an item or bag in the catalog: " + code);
        }
        return offer(listing, onSale);
    }
    private static ShopOffer offer(Listing listing, boolean onSale) {
        int price = onSale ? listing.price() * SALE_PRICE_PERMILLE / PERMILLE : listing.price();
        return new ShopOffer(listing.code(), listing.rarity(), price, onSale);
    }
    private Map<Rarity, List<Listing>> buckets(ClassCode classCode) {
        Map<Rarity, List<Listing>> buckets = new EnumMap<>(Rarity.class);
        listings.stream()
                .filter(listing -> listing.offeredTo(classCode))
                .forEach(listing -> buckets.computeIfAbsent(listing.rarity(), ignored -> new ArrayList<>()).add(listing));
        return buckets;
    }
    private static Map<Rarity, Integer> weights(Round round, Map<Rarity, List<Listing>> buckets) {
        int[] odds = oddsPercent(round);
        Map<Rarity, Integer> weights = new EnumMap<>(Rarity.class);
        for (Rarity rarity : Rarity.values()) {
            int weight = rarity.ordinal() < odds.length ? odds[rarity.ordinal()] : 0;
            if (weight > 0 && buckets.containsKey(rarity)) {
                weights.put(rarity, weight);
            }
        }
        if (weights.isEmpty()) {
            throw new IllegalStateException("round " + round.value() + " has no shop entry in any rarity with odds");
        }
        return weights;
    }
    private static Rarity pickRarity(Map<Rarity, Integer> weights, int draw) {
        int cumulative = 0;
        for (Map.Entry<Rarity, Integer> weight : weights.entrySet()) {
            cumulative += weight.getValue();
            if (draw < cumulative) {
                return weight.getKey();
            }
        }
        throw new IllegalStateException("draw " + draw + " exceeds the total weight " + cumulative);
    }
    /** GDD 2.4 table in {@link Rarity} order: COMMON, RARE, EPIC, LEGENDARY, GODLY. */
    private static int[] oddsPercent(Round round) {
        int value = round.value();
        if (value <= 2) {
            return new int[] {80, 20, 0, 0, 0};
        }
        if (value <= 4) {
            return new int[] {55, 35, 10, 0, 0};
        }
        if (value <= 7) {
            return new int[] {35, 35, 22, 8, 0};
        }
        if (value <= 11) {
            return new int[] {20, 30, 28, 17, 5};
        }
        return new int[] {10, 22, 30, 25, 13};
    }
    private static Listing listing(Item item) {
        return new Listing(item.code(), item.rarity(), item.price(), item.shopEligible(), item.onSaleEligible(), item.classPool());
    }
    private static Listing listing(Bag bag) {
        return new Listing(bag.code(), bag.rarity(), bag.price(), bag.shopEligible(), true, bag.classPool());
    }
}
