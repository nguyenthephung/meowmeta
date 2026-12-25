package dev.meowmeta.server.shop;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ClassPool;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Rarity;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunSeed;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
class ShopRollerTest {
    private static final int SEEDS = 200;
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final ShopRoller ROLLER = new ShopRoller(CATALOG);
    private record Listing(Rarity rarity, int price, boolean shopEligible, ClassPool classPool) {
    }
    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void t2_gdd2_5_round1ShopOnlyOffersCommonOrRareEntriesOfAllOrTheRunClassOverTwoHundredSeeds(ClassCode classCode) {
        Map<ItemCode, Listing> listings = listings();
        Set<Rarity> seen = EnumSet.noneOf(Rarity.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            List<ShopOffer> offers = ROLLER.open(classCode, Round.FIRST, new RunSeed(seed * 7_919 - 100));
            assertThat(offers).hasSize(ShopRoller.SLOT_COUNT);
            for (ShopOffer offer : offers) {
                Listing listing = listings.get(offer.itemCode());
                assertThat(offer.rarity()).isIn(Rarity.COMMON, Rarity.RARE).isEqualTo(listing.rarity());
                assertThat(listing.shopEligible()).as(offer.itemCode().value()).isTrue();
                assertThat(listing.classPool()).isIn(ClassPool.ALL, ClassPool.valueOf(classCode.name()));
                seen.add(offer.rarity());
            }
        }
        assertThat(seen).containsExactlyInAnyOrder(Rarity.COMMON, Rarity.RARE);
    }
    @Test
    void gdd2_5_onSaleOffersCostTheCatalogPriceTimesFiveHundredPermilleRoundedDown() {
        Map<ItemCode, Listing> listings = listings();
        Set<Boolean> saleStates = new java.util.HashSet<>();
        for (long seed = 0; seed < SEEDS; seed++) {
            for (ShopOffer offer : ROLLER.open(ClassCode.RICH, Round.FIRST, new RunSeed(seed))) {
                int catalogPrice = listings.get(offer.itemCode()).price();
                assertThat(offer.price()).isEqualTo(offer.onSale() ? catalogPrice * 500 / 1_000 : catalogPrice);
                saleStates.add(offer.onSale());
            }
        }
        assertThat(saleStates).containsExactlyInAnyOrder(true, false);
    }
    @Test
    void gdd2_5_emptyRarityBucketsAreDroppedAndTheRestKeepTheirWeights() {
        Set<Rarity> seen = EnumSet.noneOf(Rarity.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            ROLLER.open(ClassCode.CHAOS, new Round(5), new RunSeed(seed)).forEach(offer -> seen.add(offer.rarity()));
        }
        assertThat(seen).containsExactlyInAnyOrder(Rarity.COMMON, Rarity.RARE, Rarity.EPIC);
    }
    @Test
    void gdd1_3_theSameRunSeedAlwaysOpensTheSameShop() {
        RunSeed seed = new RunSeed(-4_242_424_242L);
        assertThat(ROLLER.open(ClassCode.EMO, Round.FIRST, seed)).isEqualTo(ROLLER.open(ClassCode.EMO, Round.FIRST, seed));
    }
    @Test
    void gdd2_5_paidRollZeroWouldRedrawEverySlotExactlyLikeTheOpeningShop() {
        RunSeed seed = new RunSeed(77L);
        List<ShopOffer> opening = ROLLER.open(ClassCode.TECH, Round.FIRST, seed);

        List<ShopSlot> rerolled = ROLLER.roll(ClassCode.TECH, Round.FIRST, seed, 0, unreserved(opening));

        assertThat(rerolled).isEqualTo(unreserved(opening));
    }

    @Test
    void gdd2_5_paidRollKRedrawsOnlyUnreservedSlotsInSlotOrderFromSubSeedShopRoundK() {
        RunSeed seed = new RunSeed(-9_001L);
        Round round = new Round(3);
        List<ShopOffer> everySlotRolled = ROLLER.roll(ClassCode.CHAOS, round, seed, 2, unreserved(ROLLER.open(ClassCode.CHAOS, round, seed)))
                .stream().map(slot -> slot.offer().orElseThrow()).toList();
        ShopOffer kept = new ShopOffer(new ItemCode("EL_GATO"), Rarity.EPIC, 8, false);
        List<ShopSlot> before = List.of(
                ShopSlot.bought(0),
                new ShopSlot(1, Optional.of(kept), true),
                ShopSlot.bought(2),
                new ShopSlot(3, Optional.of(kept), true),
                ShopSlot.offering(4, kept));

        List<ShopSlot> after = ROLLER.roll(ClassCode.CHAOS, round, seed, 2, before);

        assertThat(after).containsExactly(
                ShopSlot.offering(0, everySlotRolled.get(0)),
                new ShopSlot(1, Optional.of(kept), true),
                ShopSlot.offering(2, everySlotRolled.get(1)),
                new ShopSlot(3, Optional.of(kept), true),
                ShopSlot.offering(4, everySlotRolled.get(2)));
    }

    @Test
    void gdd2_5_aStoredOfferIsRepricedFromTheCatalog() {
        assertThat(ROLLER.offer(new ItemCode("EL_GATO"), true)).isEqualTo(new ShopOffer(new ItemCode("EL_GATO"), Rarity.EPIC, 4, true));
        assertThat(ROLLER.offer(new ItemCode("BELT_POUCH"), false)).isEqualTo(new ShopOffer(new ItemCode("BELT_POUCH"), Rarity.COMMON, 3, false));
    }
    private static List<ShopSlot> unreserved(List<ShopOffer> offers) {
        return IntStream.range(0, offers.size()).mapToObj(index -> ShopSlot.offering(index, offers.get(index))).toList();
    }

    private static Map<ItemCode, Listing> listings() {
        Map<ItemCode, Listing> listings = new HashMap<>();
        Stream<Item> items = CATALOG.catalog().items().stream();
        items.forEach(item -> listings.put(item.code(), new Listing(item.rarity(), item.price(), item.shopEligible(), item.classPool())));
        for (Bag bag : CATALOG.catalog().bags()) {
            listings.put(bag.code(), new Listing(bag.rarity(), bag.price(), bag.shopEligible(), bag.classPool()));
        }
        return listings;
    }
}
