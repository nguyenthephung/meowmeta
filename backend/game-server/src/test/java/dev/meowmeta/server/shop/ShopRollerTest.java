package dev.meowmeta.server.shop;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ClassPool;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Rarity;
import dev.meowmeta.engine.catalog.ShopRule;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunSeed;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
class ShopRollerTest {
    private static final int SEEDS = 200;
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final ShopRule SHOP_RULE = CATALOG.catalog().rules().shop();
    private static final ShopRoller ROLLER = new ShopRoller(CATALOG);
    private static final Permille NO_BONUS = new Permille(0);
    private static final Permille ONE_CLOVER = new Permille(100);
    private static final int MEASURED_ROLLS = 10_000;
    private static final int V1_SEEDS = 10_000;
    private static final int V1_ROLLS = 20;
    private static final List<Round> V1_ROUNDS = IntStream.of(1, 2, 5, 8, 12, 18).mapToObj(Round::new).toList();
    private static final long RESERVE_MASK_SALT = 0x5EED_CAFE_F00DL;
    private static final int MAX_REPORTED_FAILURES = 5;
    private static final List<ShopSlot> EVERY_SLOT_EMPTY = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
    private static final Map<String, Map<Rarity, List<ItemCode>>> POSITIVE_ITEM_BUCKETS = new ConcurrentHashMap<>();
    private static final Map<String, Map<Rarity, List<ItemCode>>> POSITIVE_BAG_BUCKETS = new ConcurrentHashMap<>();
    private record Listing(Rarity rarity, int price, boolean shopEligible, ClassPool classPool, boolean bag) {
    }
    private record Roll(ClassCode classCode, Round round, RunSeed seed, int seedIndex, List<ShopSlot> before, List<ShopSlot> after) {
    }
    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void t2_gdd2_5_round1ShopOnlyOffersCommonOrRareEntriesOfAllOrTheRunClassOverTwoHundredSeeds(ClassCode classCode) {
        Map<ItemCode, Listing> listings = listings();
        Set<Rarity> seen = EnumSet.noneOf(Rarity.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            List<ShopOffer> offers = offers(ROLLER.open(classCode, Round.FIRST, new RunSeed(seed * 7_919 - 100), NO_BONUS));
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
        Set<Boolean> saleStates = new HashSet<>();
        for (long seed = 0; seed < SEEDS; seed++) {
            for (ShopOffer offer : offers(ROLLER.open(ClassCode.RICH, Round.FIRST, new RunSeed(seed), NO_BONUS))) {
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
            List<ShopOffer> base = offers(ROLLER.open(ClassCode.RICH, Round.FIRST, runSeed, NO_BONUS));
            List<ShopOffer> clover = offers(ROLLER.open(ClassCode.RICH, Round.FIRST, runSeed, ONE_CLOVER));
            SeededRng draws = new SeededRng(runSeed.subSeed(RunSeed.Domain.SHOP, Round.FIRST, 0));
            for (int slot = 0; slot < ShopRoller.SLOT_COUNT; slot++) {
                draws.next();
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
    void phase65_onSaleBonusOfNineHundredFiftyIsCappedAtFourHundredPermilleOverTenThousandRolls() {
        Permille hugeBonus = new Permille(950);
        int onSale = 0;
        int eligibleSlots = 0;
        for (long seed = 0; seed < MEASURED_ROLLS; seed++) {
            RunSeed runSeed = new RunSeed(seed * 73_939 + 17);
            List<ShopOffer> offers = offers(ROLLER.open(ClassCode.CHAOS, Round.FIRST, runSeed, hugeBonus));
            SeededRng draws = new SeededRng(runSeed.subSeed(RunSeed.Domain.SHOP, Round.FIRST, 0));
            for (int slot = 0; slot < ShopRoller.SLOT_COUNT; slot++) {
                draws.next();
                draws.next();
                draws.next();
                int saleDraw = draws.below(1_000);
                ShopOffer offer = offers.get(slot);
                boolean eligible = onSaleEligible(offer.itemCode());
                assertThat(offer.onSale()).isEqualTo(eligible && saleDraw < 400);
                if (eligible) {
                    onSale += offer.onSale() ? 1 : 0;
                    eligibleSlots++;
                }
            }
        }
        assertThat(1_000 * onSale / eligibleSlots).as("On Sale permille capped at 400").isBetween(370, 430);
    }
    @Test
    void gdd2_5_shopRoll_aPaidRollUsesTheCappedBonusOnlyForTheSlotsItRedraws() {
        RunSeed seed = new RunSeed(2_026L);
        Round round = new Round(3);
        List<ShopSlot> opening = ROLLER.open(ClassCode.RICH, round, seed, NO_BONUS);
        ShopSlot kept = new ShopSlot(0, Optional.of(new ShopOffer(new ItemCode("POP_CAT"), Rarity.COMMON, 4, false)), true);
        List<ShopSlot> before = new ArrayList<>(opening);
        before.set(0, kept);
        List<ShopSlot> rolled = ROLLER.roll(ClassCode.RICH, round, seed, 1, before, new Permille(900));
        assertThat(rolled.get(0)).isEqualTo(kept);
        SeededRng draws = new SeededRng(seed.subSeed(RunSeed.Domain.SHOP, round, 1));
        for (int slot = 1; slot < ShopRoller.SLOT_COUNT; slot++) {
            draws.next();
            draws.next();
            draws.next();
            int saleDraw = draws.below(1_000);
            ShopOffer offer = rolled.get(slot).offer().orElseThrow();
            assertThat(offer.onSale()).isEqualTo(onSaleEligible(offer.itemCode()) && saleDraw < 400);
        }
    }
    @ParameterizedTest
    @EnumSource(ClassCode.class)
    void phase65_monteCarloBagShareAndLegendaryGodlyRollRatesMatchTargetsOverTenThousandRolls(ClassCode classCode) {
        Map<ItemCode, Listing> listings = listings();
        Round round1 = Round.FIRST;
        Round round6 = new Round(6);
        Round round14 = new Round(14);
        int r1BagSlots = 0;
        int r14BagSlots = 0;
        int r6RollsWithLegendary = 0;
        int r14RollsWithLegendary = 0;
        int r14RollsWithGodly = 0;
        for (long seed = 0; seed < MEASURED_ROLLS; seed++) {
            RunSeed runSeed = new RunSeed(seed * 1_000_003L + classCode.ordinal() * 97L);
            for (ShopOffer offer : offers(ROLLER.open(classCode, round1, runSeed, NO_BONUS))) {
                r1BagSlots += listings.get(offer.itemCode()).bag() ? 1 : 0;
            }
            List<ShopOffer> r6Offers = offers(ROLLER.open(classCode, round6, runSeed, NO_BONUS));
            assertThat(r6Offers).noneMatch(offer -> offer.rarity() == Rarity.GODLY);
            r6RollsWithLegendary += r6Offers.stream().anyMatch(offer -> offer.rarity() == Rarity.LEGENDARY) ? 1 : 0;

            List<ShopOffer> r14Offers = offers(ROLLER.open(classCode, round14, runSeed, NO_BONUS));
            for (ShopOffer offer : r14Offers) {
                r14BagSlots += listings.get(offer.itemCode()).bag() ? 1 : 0;
            }
            r14RollsWithLegendary += r14Offers.stream().anyMatch(offer -> offer.rarity() == Rarity.LEGENDARY) ? 1 : 0;
            r14RollsWithGodly += r14Offers.stream().anyMatch(offer -> offer.rarity() == Rarity.GODLY) ? 1 : 0;
        }
        int totalSlots = MEASURED_ROLLS * ShopRoller.SLOT_COUNT;
        assertThat(r1BagSlots * 1_000 / totalSlots).as("%s R1 bag permille per slot", classCode).isBetween(190, 250);
        assertThat(r14BagSlots * 1_000 / totalSlots).as("%s R14 bag permille per slot", classCode).isBetween(60, 100);
        assertThat(r6RollsWithLegendary * 1_000 / MEASURED_ROLLS).as("%s R6 P(>=1 LEGENDARY) permille", classCode).isBetween(90, 160);
        assertThat(r14RollsWithLegendary * 1_000 / MEASURED_ROLLS).as("%s R14 P(>=1 LEGENDARY) permille", classCode).isBetween(430, 530);
        assertThat(r14RollsWithGodly * 1_000 / MEASURED_ROLLS).as("%s R14 P(>=1 GODLY) permille", classCode).isBetween(170, 260);
    }
    @Test
    void gdd1_3_theSameRunSeedAlwaysOpensTheSameShop() {
        RunSeed seed = new RunSeed(-4_242_424_242L);
        assertThat(ROLLER.open(ClassCode.EMO, Round.FIRST, seed, NO_BONUS)).isEqualTo(ROLLER.open(ClassCode.EMO, Round.FIRST, seed, NO_BONUS));
    }
    @Test
    void gdd2_5_paidRollZeroWouldRedrawEverySlotExactlyLikeTheOpeningShop() {
        RunSeed seed = new RunSeed(77L);
        List<ShopSlot> opening = ROLLER.open(ClassCode.TECH, Round.FIRST, seed, NO_BONUS);

        List<ShopSlot> rerolled = ROLLER.roll(ClassCode.TECH, Round.FIRST, seed, 0, opening, NO_BONUS);

        assertThat(rerolled).isEqualTo(opening);
    }

    @Test
    void gdd2_5_paidRollKRedrawsOnlyUnreservedSlotsInSlotOrderFromSubSeedShopRoundKAndAReservedCodeOutsideTheRoundOddsShiftsNothing() {
        RunSeed seed = new RunSeed(-9_001L);
        Round round = new Round(3);
        List<ShopOffer> everySlotRolled = offers(ROLLER.roll(ClassCode.CHAOS, round, seed, 2, EVERY_SLOT_EMPTY, NO_BONUS));
        ShopOffer kept = new ShopOffer(new ItemCode("GIGACHAD_CAT"), Rarity.GODLY, 14, false);
        ShopOffer stale = new ShopOffer(new ItemCode("EL_GATO"), Rarity.EPIC, 8, false);
        List<ShopSlot> before = List.of(
                ShopSlot.bought(0),
                new ShopSlot(1, Optional.of(kept), true),
                ShopSlot.bought(2),
                new ShopSlot(3, Optional.of(kept), true),
                ShopSlot.offering(4, stale));

        List<ShopSlot> after = ROLLER.roll(ClassCode.CHAOS, round, seed, 2, before, NO_BONUS);

        assertThat(after).containsExactly(
                ShopSlot.offering(0, everySlotRolled.get(0)),
                new ShopSlot(1, Optional.of(kept), true),
                ShopSlot.offering(2, everySlotRolled.get(1)),
                new ShopSlot(3, Optional.of(kept), true),
                ShopSlot.offering(4, everySlotRolled.get(2)));
    }

    @Test
    void v1_gdd2_5_qv2_afterTheOpeningAndTwentyRollsTheFiveSlotsHoldPairwiseDistinctCodesCountingReservedSlotsOverTenThousandSeeds() {
        List<String> failures = new ArrayList<>();
        int[] rolls = {0};
        forEachV1Roll(roll -> {
            rolls[0]++;
            Set<ItemCode> codes = new HashSet<>();
            for (ShopSlot slot : roll.after()) {
                if (slot.offer().isEmpty() || !codes.add(slot.offer().get().itemCode())) {
                    report(failures, roll, "slot " + slot.slotIndex() + " is empty or repeats a code");
                }
            }
            for (int index = 0; index < ShopRoller.SLOT_COUNT; index++) {
                if (roll.before().get(index).reserved() && !roll.before().get(index).equals(roll.after().get(index))) {
                    report(failures, roll, "reserved slot " + index + " changed");
                }
            }
        });
        assertThat(rolls[0]).isEqualTo(ClassCode.values().length * V1_ROUNDS.size() * V1_SEEDS * (V1_ROLLS + 1));
        assertThat(failures).isEmpty();
    }

    @Test
    void phase65_everyRedrawnSlotTakesExactlyFourDrawsSoTheFourthDrawOfTheNthRedrawnSlotIsDrawNumberFourNPlusFour() {
        assertThat(ShopRoller.DRAWS_PER_SLOT).isEqualTo(4);
        List<String> failures = new ArrayList<>();
        forEachV1Roll(roll -> {
            SeededRng raw = new SeededRng(roll.seed().subSeed(RunSeed.Domain.SHOP, roll.round(), roll.seedIndex()));
            for (int index = 0; index < ShopRoller.SLOT_COUNT; index++) {
                if (roll.before().get(index).reserved()) {
                    continue;
                }
                for (int draw = 1; draw < ShopRoller.DRAWS_PER_SLOT; draw++) {
                    raw.next();
                }
                int saleDraw = raw.below(1_000);
                ShopOffer offer = roll.after().get(index).offer().orElseThrow();
                if (offer.onSale() != (onSaleEligible(offer.itemCode()) && saleDraw < 100)) {
                    report(failures, roll, "slot " + index + " did not read its On Sale draw at its fourth draw");
                }
            }
        });
        assertThat(failures).isEmpty();
    }

    @Test
    void phase65_aSlotWhoseExclusionsLeaveEveryPoolBucketOpenAndMissItsSelectedBucketGetsExactlyTheUnexcludedOffer() {
        Map<ItemCode, Listing> listings = listings();
        List<String> failures = new ArrayList<>();
        int[] compared = {0};
        forEachV1Roll(roll -> {
            UnexcludedDraws unexcluded = new UnexcludedDraws(roll.classCode(), roll.round(), roll.seed(), roll.seedIndex());
            Map<Rarity, List<ItemCode>> itemBuckets = positiveItemBuckets(roll.classCode(), roll.round());
            Map<Rarity, List<ItemCode>> bagBuckets = positiveBagBuckets(roll.classCode(), roll.round());
            Set<ItemCode> excluded = new HashSet<>();
            roll.before().stream().filter(ShopSlot::reserved).forEach(slot -> excluded.add(slot.offer().orElseThrow().itemCode()));
            for (int index = 0; index < ShopRoller.SLOT_COUNT; index++) {
                if (roll.before().get(index).reserved()) {
                    continue;
                }
                ShopOffer independent = unexcluded.next();
                ShopOffer drawn = roll.after().get(index).offer().orElseThrow();
                boolean everyItemBucketOpen = itemBuckets.values().stream().allMatch(bucket -> !excluded.containsAll(bucket));
                boolean everyBagBucketOpen = bagBuckets.values().stream().allMatch(bucket -> !excluded.containsAll(bucket));
                Map<Rarity, List<ItemCode>> chosenPool = listings.get(independent.itemCode()).bag() ? bagBuckets : itemBuckets;
                boolean chosenBucketUntouched = chosenPool.get(independent.rarity()).stream().noneMatch(excluded::contains);
                if (everyItemBucketOpen && everyBagBucketOpen && chosenBucketUntouched) {
                    compared[0]++;
                    if (!drawn.equals(independent)) {
                        report(failures, roll, "slot " + index + " drew " + drawn + " instead of unexcluded " + independent);
                    }
                }
                excluded.add(drawn.itemCode());
            }
        });
        assertThat(compared[0]).as("slots compared with the unexcluded oracle").isPositive();
        assertThat(failures).isEmpty();
    }

    @Test
    void phase65_anExhaustedBagPoolFallsBackToItemsInFourDrawsAndAnExhaustedTotalPoolLeavesTheSlotEmpty() {
        ShopRoller.Listing commonA = synthetic("SYNTH_COMMON_A", Rarity.COMMON);
        ShopRoller.Listing commonB = synthetic("SYNTH_COMMON_B", Rarity.COMMON);
        ShopRoller.Listing rare = synthetic("SYNTH_RARE", Rarity.RARE);
        ShopRoller.Listing epic = synthetic("SYNTH_EPIC", Rarity.EPIC);
        ShopRoller.Listing onlyBag = synthetic("SYNTH_BAG", Rarity.COMMON);
        ShopRoller roller = new ShopRoller(List.of(commonA, commonB, rare, epic), List.of(onlyBag), SHOP_RULE);
        ShopSlot reservedBag = new ShopSlot(0, Optional.of(roller.offer(onlyBag.code(), false)), true);
        ShopSlot reservedRare = new ShopSlot(1, Optional.of(roller.offer(rare.code(), false)), true);
        List<ShopSlot> before = List.of(reservedBag, reservedRare, ShopSlot.bought(2), ShopSlot.bought(3), ShopSlot.bought(4));
        Round round3 = new Round(3);
        int seedsWhereKindDrawAskedForABag = 0;
        int seedsWhereRarityWouldHavePickedExcludedRare = 0;
        for (long value = 0; value < SEEDS; value++) {
            RunSeed seed = new RunSeed(value * 2_654_435_761L);
            SeededRng raw = new SeededRng(seed.subSeed(RunSeed.Domain.SHOP, round3, 1));
            int kindDraw = raw.below(1_000);
            long rarityDraw = raw.next();
            int itemDraw = raw.below(2);
            int saleDraw = raw.below(1_000);
            seedsWhereKindDrawAskedForABag += kindDraw < 200 ? 1 : 0;
            seedsWhereRarityWouldHavePickedExcludedRare += Long.remainderUnsigned(rarityDraw, 100) >= 58
                    && Long.remainderUnsigned(rarityDraw, 100) < 92 ? 1 : 0;
            ItemCode expectedFirst = Long.remainderUnsigned(rarityDraw, 58 + 8) < 58
                    ? List.of(commonA, commonB).get(itemDraw).code()
                    : epic.code();

            List<ShopSlot> after = roller.roll(ClassCode.CHAOS, round3, seed, 1, before, NO_BONUS);

            assertThat(after.get(0)).isEqualTo(reservedBag);
            assertThat(after.get(1)).isEqualTo(reservedRare);
            assertThat(after.get(2).offer().orElseThrow().itemCode()).as("seed %d", value).isEqualTo(expectedFirst);
            assertThat(after.get(2).offer().orElseThrow().onSale()).isEqualTo(saleDraw < 100);
            assertThat(after.subList(2, 5)).extracting(slot -> slot.offer().orElseThrow().itemCode())
                    .containsExactlyInAnyOrder(commonA.code(), commonB.code(), epic.code());
        }
        assertThat(seedsWhereKindDrawAskedForABag).isPositive();
        assertThat(seedsWhereRarityWouldHavePickedExcludedRare).isPositive();

        ShopRoller twoItemRoller = new ShopRoller(List.of(commonA, commonB), List.of(), SHOP_RULE);
        List<ShopSlot> partial = twoItemRoller.open(ClassCode.CHAOS, Round.FIRST, new RunSeed(1L), NO_BONUS);
        assertThat(partial.subList(0, 2)).extracting(slot -> slot.offer().orElseThrow().itemCode())
                .containsExactlyInAnyOrder(commonA.code(), commonB.code());
        assertThat(partial.subList(2, 5)).containsExactly(ShopSlot.bought(2), ShopSlot.bought(3), ShopSlot.bought(4));
    }

    @Test
    void v1_gdd2_5_qv3_theRealPoolOfEveryClassHasAtLeastFiveCodesInTheOddsBucketsOfEveryRoundSoNoSlotIsEverEmpty() {
        for (ClassCode classCode : ClassCode.values()) {
            for (int value = 1; value <= 18; value++) {
                Round round = new Round(value);
                long itemCodes = positiveItemBuckets(classCode, round).values().stream().mapToLong(List::size).sum();
                assertThat(itemCodes).as("%s round %d items", classCode, value).isGreaterThanOrEqualTo(ShopRoller.SLOT_COUNT);
            }
        }
    }

    @Test
    void gdd2_5_aStoredOfferIsRepricedFromTheCatalog() {
        assertThat(ROLLER.offer(new ItemCode("EL_GATO"), true)).isEqualTo(new ShopOffer(new ItemCode("EL_GATO"), Rarity.EPIC, 4, true));
        assertThat(ROLLER.offer(new ItemCode("BELT_POUCH"), false)).isEqualTo(new ShopOffer(new ItemCode("BELT_POUCH"), Rarity.COMMON, 3, false));
    }
    @Test
    void t0b_gdd2_5_q3_piggyBankIsNeverOnSaleOverTenThousandSeededRollsEvenAtTheFullOnSaleBonus() {
        ItemCode piggyBank = new ItemCode("PIGGY_BANK");
        RunSeed seed = new RunSeed(20_260_105L);
        int piggyOffers = 0;
        int otherOnSale = 0;
        for (int roll = 1; roll <= MEASURED_ROLLS; roll++) {
            for (ShopSlot slot : ROLLER.roll(ClassCode.RICH, Round.FIRST, seed, roll, EVERY_SLOT_EMPTY, new Permille(1_000))) {
                ShopOffer offer = slot.offer().orElseThrow();
                if (offer.itemCode().equals(piggyBank)) {
                    piggyOffers++;
                    assertThat(offer.onSale()).as("roll " + roll).isFalse();
                    assertThat(offer.price()).isEqualTo(4);
                } else if (offer.onSale()) {
                    otherOnSale++;
                }
            }
        }
        assertThat(piggyOffers).isPositive();
        assertThat(otherOnSale).isPositive();
    }

    private static final class UnexcludedDraws {
        private final SeededRng rng;
        private final ShopRule.Tier tier;
        private final Map<Rarity, List<ItemCode>> itemBuckets;
        private final Map<Rarity, List<ItemCode>> bagBuckets;
        private final int totalItemWeight;
        private final int totalBagWeight;

        private UnexcludedDraws(ClassCode classCode, Round round, RunSeed seed, int seedIndex) {
            this.rng = new SeededRng(seed.subSeed(RunSeed.Domain.SHOP, round, seedIndex));
            this.tier = SHOP_RULE.tierFor(round.value());
            this.itemBuckets = positiveItemBuckets(classCode, round);
            this.bagBuckets = positiveBagBuckets(classCode, round);
            this.totalItemWeight = itemBuckets.keySet().stream().mapToInt(rarity -> tier.itemRarityWeights().get(rarity)).sum();
            this.totalBagWeight = bagBuckets.keySet().stream().mapToInt(rarity -> tier.bagRarityWeights().get(rarity)).sum();
        }

        private ShopOffer next() {
            boolean drawBag = !bagBuckets.isEmpty() && rng.below(1_000) < tier.bagChancePermille();
            Map<Rarity, List<ItemCode>> buckets = drawBag ? bagBuckets : itemBuckets;
            Map<Rarity, Integer> weights = drawBag ? tier.bagRarityWeights() : tier.itemRarityWeights();
            int totalWeight = drawBag ? totalBagWeight : totalItemWeight;
            int draw = rng.below(totalWeight);
            int cumulative = 0;
            List<ItemCode> bucket = null;
            for (Map.Entry<Rarity, List<ItemCode>> entry : buckets.entrySet()) {
                cumulative += weights.get(entry.getKey());
                if (draw < cumulative) {
                    bucket = entry.getValue();
                    break;
                }
            }
            ItemCode code = bucket.get(rng.below(bucket.size()));
            boolean saleDraw = rng.below(1_000) < SHOP_RULE.baseOnSalePermille();
            return ROLLER.offer(code, saleDraw && onSaleEligible(code));
        }
    }

    private static void forEachV1Roll(Consumer<Roll> check) {
        for (ClassCode classCode : ClassCode.values()) {
            for (Round round : V1_ROUNDS) {
                for (long value = 0; value < V1_SEEDS; value++) {
                    RunSeed seed = new RunSeed(value * 6_364_136_223_846_793_005L + classCode.ordinal() * 1_009L + round.value());
                    SeededRng reserveMask = new SeededRng(seed.value() ^ RESERVE_MASK_SALT);
                    List<ShopSlot> before = EVERY_SLOT_EMPTY;
                    for (int seedIndex = 0; seedIndex <= V1_ROLLS; seedIndex++) {
                        List<ShopSlot> after = ROLLER.roll(classCode, round, seed, seedIndex, before, NO_BONUS);
                        check.accept(new Roll(classCode, round, seed, seedIndex, before, after));
                        before = playerActions(after, reserveMask);
                    }
                }
            }
        }
    }

    private static List<ShopSlot> playerActions(List<ShopSlot> shop, SeededRng reserveMask) {
        List<ShopSlot> next = new ArrayList<>();
        for (ShopSlot slot : shop) {
            int action = reserveMask.below(6);
            if (action < 2 && slot.offer().isPresent()) {
                next.add(new ShopSlot(slot.slotIndex(), slot.offer(), true));
            } else if (action == 2) {
                next.add(ShopSlot.bought(slot.slotIndex()));
            } else {
                next.add(new ShopSlot(slot.slotIndex(), slot.offer(), false));
            }
        }
        return next;
    }

    private static void report(List<String> failures, Roll roll, String what) {
        if (failures.size() < MAX_REPORTED_FAILURES) {
            failures.add(roll.classCode() + " round " + roll.round().value() + " seed " + roll.seed().value() + " roll " + roll.seedIndex() + ": " + what
                    + " in " + roll.after());
        }
    }

    private static Map<Rarity, List<ItemCode>> positiveItemBuckets(ClassCode classCode, Round round) {
        return POSITIVE_ITEM_BUCKETS.computeIfAbsent(classCode + "/" + round.value(), ignored ->
                itemBuckets(classCode, SHOP_RULE.tierFor(round.value()).itemRarityWeights()));
    }

    private static Map<Rarity, List<ItemCode>> positiveBagBuckets(ClassCode classCode, Round round) {
        return POSITIVE_BAG_BUCKETS.computeIfAbsent(classCode + "/" + round.value(), ignored ->
                bagBuckets(classCode, SHOP_RULE.tierFor(round.value()).bagRarityWeights()));
    }

    private static Map<Rarity, List<ItemCode>> itemBuckets(ClassCode classCode, Map<Rarity, Integer> weights) {
        Map<Rarity, List<ItemCode>> buckets = new EnumMap<>(Rarity.class);
        CATALOG.catalog().items().stream()
                .filter(item -> offeredTo(item.shopEligible(), item.classPool(), classCode) && weights.getOrDefault(item.rarity(), 0) > 0)
                .forEach(item -> buckets.computeIfAbsent(item.rarity(), ignored -> new ArrayList<>()).add(item.code()));
        return buckets;
    }

    private static Map<Rarity, List<ItemCode>> bagBuckets(ClassCode classCode, Map<Rarity, Integer> weights) {
        Map<Rarity, List<ItemCode>> buckets = new EnumMap<>(Rarity.class);
        CATALOG.catalog().bags().stream()
                .filter(bag -> offeredTo(bag.shopEligible(), bag.classPool(), classCode) && weights.getOrDefault(bag.rarity(), 0) > 0)
                .forEach(bag -> buckets.computeIfAbsent(bag.rarity(), ignored -> new ArrayList<>()).add(bag.code()));
        return buckets;
    }

    private static boolean offeredTo(boolean shopEligible, ClassPool classPool, ClassCode classCode) {
        return shopEligible && (classPool == ClassPool.ALL || classPool.name().equals(classCode.name()));
    }

    private static ShopRoller.Listing synthetic(String code, Rarity rarity) {
        return new ShopRoller.Listing(new ItemCode(code), rarity, 3, true, true, ClassPool.ALL);
    }

    private static boolean onSaleEligible(ItemCode code) {
        return CATALOG.item(code).map(Item::onSaleEligible).orElse(true);
    }
    private static List<ShopOffer> offers(List<ShopSlot> slots) {
        return slots.stream().map(slot -> slot.offer().orElseThrow()).toList();
    }

    private static Map<ItemCode, Listing> listings() {
        Map<ItemCode, Listing> listings = new HashMap<>();
        Stream<Item> items = CATALOG.catalog().items().stream();
        items.forEach(item -> listings.put(item.code(), new Listing(item.rarity(), item.price(), item.shopEligible(), item.classPool(), false)));
        for (Bag bag : CATALOG.catalog().bags()) {
            listings.put(bag.code(), new Listing(bag.rarity(), bag.price(), bag.shopEligible(), bag.classPool(), true));
        }
        return listings;
    }
}
