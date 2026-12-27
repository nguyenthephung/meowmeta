package dev.meowmeta.server.shop;
import static org.assertj.core.api.Assertions.assertThat;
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
import java.nio.file.Path;
import java.util.EnumMap;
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
    private static final Permille NO_BONUS = new Permille(0);
    private static final Permille ONE_CLOVER = new Permille(100);
    private static final int MEASURED_ROLLS = 10_000;
    private record Listing(Rarity rarity, int price, boolean shopEligible, ClassPool classPool) {
    }
    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void t2_gdd2_5_round1ShopOnlyOffersCommonOrRareEntriesOfAllOrTheRunClassOverTwoHundredSeeds(ClassCode classCode) {
        Map<ItemCode, Listing> listings = listings();
        Set<Rarity> seen = EnumSet.noneOf(Rarity.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            List<ShopOffer> offers = ROLLER.open(classCode, Round.FIRST, new RunSeed(seed * 7_919 - 100), NO_BONUS);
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
            for (ShopOffer offer : ROLLER.open(ClassCode.RICH, Round.FIRST, new RunSeed(seed), NO_BONUS)) {
                int catalogPrice = listings.get(offer.itemCode()).price();
                assertThat(offer.price()).isEqualTo(offer.onSale() ? catalogPrice * 500 / 1_000 : catalogPrice);
                saleStates.add(offer.onSale());
            }
        }
        assertThat(saleStates).containsExactlyInAnyOrder(true, false);
    }
    @Test
    void gdd2_5_shopRoll_oneCloverRaisesTheOnSaleThresholdFromOneHundredToTwoHundredOverTenThousandSeededRolls() {
        int baseOnSale = 0;
        int cloverOnSale = 0;
        int slots = 0;
        for (long seed = 0; seed < MEASURED_ROLLS; seed++) {
            RunSeed runSeed = new RunSeed(seed * 104_729 + 13);
            List<ShopOffer> base = ROLLER.open(ClassCode.RICH, Round.FIRST, runSeed, NO_BONUS);
            List<ShopOffer> clover = ROLLER.open(ClassCode.RICH, Round.FIRST, runSeed, ONE_CLOVER);
            SeededRng draws = new SeededRng(runSeed.subSeed(RunSeed.Domain.SHOP, Round.FIRST, 0));
            for (int slot = 0; slot < ShopRoller.SLOT_COUNT; slot++) {
                draws.next();
                draws.next();
                int saleDraw = draws.below(1_000);
                assertThat(clover.get(slot).itemCode()).isEqualTo(base.get(slot).itemCode());
                boolean eligible = onSaleEligible(base.get(slot).itemCode());
                assertThat(base.get(slot).onSale()).isEqualTo(eligible && saleDraw < 100);
                assertThat(clover.get(slot).onSale()).isEqualTo(eligible && saleDraw < 200);
                if (!eligible) {
                    continue;
                }
                baseOnSale += base.get(slot).onSale() ? 1 : 0;
                cloverOnSale += clover.get(slot).onSale() ? 1 : 0;
                slots++;
            }
        }
        assertThat(1_000 * baseOnSale / slots).as("On Sale permille without a clover").isBetween(90, 110);
        assertThat(1_000 * cloverOnSale / slots).as("On Sale permille with one clover").isBetween(190, 210);
    }
    @Test
    void gdd2_5_shopRoll_theOnSaleThresholdIsCappedAtOneThousandSoEveryOnSaleEligibleSlotIsOnSale() {
        for (long seed = 0; seed < SEEDS; seed++) {
            assertThat(ROLLER.open(ClassCode.RICH, Round.FIRST, new RunSeed(seed), new Permille(950)))
                    .allSatisfy(offer -> assertThat(offer.onSale()).isEqualTo(onSaleEligible(offer.itemCode())));
        }
    }
    @Test
    void gdd2_5_shopRoll_aPaidRollUsesTheBonusOnlyForTheSlotsItRedraws() {
        RunSeed seed = new RunSeed(2_026L);
        Round round = new Round(3);
        List<ShopSlot> before = unreserved(ROLLER.open(ClassCode.RICH, round, seed, NO_BONUS));
        List<ShopSlot> rolled = ROLLER.roll(ClassCode.RICH, round, seed, 1, before, new Permille(900));
        assertThat(rolled).allSatisfy(slot -> assertThat(slot.offer().orElseThrow().onSale())
                .isEqualTo(onSaleEligible(slot.offer().orElseThrow().itemCode())));
    }
    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void t1_gdd2_5_roundFiveShopsDrawLegendaryAtItsEightPercentOddsNowThatNoBucketIsEmpty(ClassCode classCode) {
        Map<Rarity, Integer> drawn = new EnumMap<>(Rarity.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            ROLLER.open(classCode, new Round(5), new RunSeed(seed), NO_BONUS).forEach(offer -> drawn.merge(offer.rarity(), 1, Integer::sum));
        }
        int offers = SEEDS * ShopRoller.SLOT_COUNT;
        assertThat(drawn.keySet()).containsExactlyInAnyOrder(Rarity.COMMON, Rarity.RARE, Rarity.EPIC, Rarity.LEGENDARY);
        assertThat(drawn.get(Rarity.LEGENDARY) * 1_000 / offers).as("LEGENDARY permille of %d offers", offers).isBetween(60, 100);
    }
    @Test
    void gdd1_3_theSameRunSeedAlwaysOpensTheSameShop() {
        RunSeed seed = new RunSeed(-4_242_424_242L);
        assertThat(ROLLER.open(ClassCode.EMO, Round.FIRST, seed, NO_BONUS)).isEqualTo(ROLLER.open(ClassCode.EMO, Round.FIRST, seed, NO_BONUS));
    }
    @Test
    void gdd2_5_paidRollZeroWouldRedrawEverySlotExactlyLikeTheOpeningShop() {
        RunSeed seed = new RunSeed(77L);
        List<ShopOffer> opening = ROLLER.open(ClassCode.TECH, Round.FIRST, seed, NO_BONUS);

        List<ShopSlot> rerolled = ROLLER.roll(ClassCode.TECH, Round.FIRST, seed, 0, unreserved(opening), NO_BONUS);

        assertThat(rerolled).isEqualTo(unreserved(opening));
    }

    @Test
    void gdd2_5_paidRollKRedrawsOnlyUnreservedSlotsInSlotOrderFromSubSeedShopRoundK() {
        RunSeed seed = new RunSeed(-9_001L);
        Round round = new Round(3);
        List<ShopOffer> everySlotRolled = ROLLER.roll(ClassCode.CHAOS, round, seed, 2, unreserved(ROLLER.open(ClassCode.CHAOS, round, seed, NO_BONUS)), NO_BONUS)
                .stream().map(slot -> slot.offer().orElseThrow()).toList();
        ShopOffer kept = new ShopOffer(new ItemCode("EL_GATO"), Rarity.EPIC, 8, false);
        List<ShopSlot> before = List.of(
                ShopSlot.bought(0),
                new ShopSlot(1, Optional.of(kept), true),
                ShopSlot.bought(2),
                new ShopSlot(3, Optional.of(kept), true),
                ShopSlot.offering(4, kept));

        List<ShopSlot> after = ROLLER.roll(ClassCode.CHAOS, round, seed, 2, before, NO_BONUS);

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
    @Test
    void t0b_gdd2_5_q3_piggyBankIsNeverOnSaleOverTenThousandSeededRollsEvenAtTheFullOnSaleBonus() {
        ItemCode piggyBank = new ItemCode("PIGGY_BANK");
        List<ShopSlot> everySlot = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
        RunSeed seed = new RunSeed(20_260_105L);
        int piggyOffers = 0;
        int otherOffers = 0;
        for (int roll = 1; roll <= MEASURED_ROLLS; roll++) {
            for (ShopSlot slot : ROLLER.roll(ClassCode.RICH, Round.FIRST, seed, roll, everySlot, new Permille(1_000))) {
                ShopOffer offer = slot.offer().orElseThrow();
                if (offer.itemCode().equals(piggyBank)) {
                    piggyOffers++;
                    assertThat(offer.onSale()).as("roll " + roll).isFalse();
                    assertThat(offer.price()).isEqualTo(4);
                } else {
                    otherOffers++;
                    assertThat(offer.onSale()).as(offer.itemCode() + " at roll " + roll).isTrue();
                }
            }
        }
        assertThat(piggyOffers).isPositive();
        assertThat(otherOffers).isPositive();
    }
    private static boolean onSaleEligible(ItemCode code) {
        return CATALOG.item(code).map(Item::onSaleEligible).orElse(true);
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
