package dev.meowmeta.engine.shop;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.LayoutFixtures;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
class ShopGoldEffectsTest {
    private static final PlacedBag STARTER_AT_ORIGIN = bag("bag00001", "STARTER_BACKPACK", 0, 0);
    @Test
    void gdd2_5_belugaInTheGridEarnsOneGoldAtShopEndAndNoneAtShopStart() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN), placed("beluga01", "BELUGA", 0, 0));
        assertThat(ShopGoldEffects.shopEnd(loadout)).isEqualTo(1);
        assertThat(ShopGoldEffects.shopStart(loadout)).isZero();
    }
    @Test
    void gdd2_5_piggyBankAloneEarnsOneGoldAtShopStartAndNoneAtShopEnd() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN), placed("piggy001", "PIGGY_BANK", 0, 1));
        assertThat(ShopGoldEffects.shopStart(loadout)).isEqualTo(1);
        assertThat(ShopGoldEffects.shopEnd(loadout)).isZero();
    }
    @Test
    void gdd6_3_starTargetCountAtLeast_piggyBankWithTwoItemsOnItsStarsEarnsOneMoreGold() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN),
                placed("piggy001", "PIGGY_BANK", 0, 1),
                placed("fish0001", "DRIED_FISH", 0, 0),
                placed("fish0002", "DRIED_FISH", 1, 2));
        assertThat(ShopGoldEffects.shopStart(loadout)).isEqualTo(2);
    }
    @Test
    void gdd2_2_oneLargeItemOnTwoPiggyBankStarsIsOneStarLinkSoTheBonusGoldNeedsASecondItem() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN),
                placed("piggy001", "PIGGY_BANK", 0, 1),
                placed("bongo001", "BONGO_CAT", 0, 0));
        assertThat(ShopGoldEffects.shopStart(loadout)).isEqualTo(1);
    }
    @Test
    void gdd6_3_bagItemCountAtLeast_cashSuitcaseHoldingThreeItemsEarnsOneGoldAtShopStart() {
        PlacedBag suitcase = bag("bag00002", "RICH_CASH_SUITCASE", 0, 0);
        PlacedItem first = placed("fish0001", "DRIED_FISH", 0, 0);
        PlacedItem second = placed("fish0002", "DRIED_FISH", 1, 0);
        assertThat(ShopGoldEffects.shopStart(loadout(List.of(suitcase), first, second))).isZero();
        assertThat(ShopGoldEffects.shopStart(loadout(List.of(suitcase), first, second, placed("fish0003", "DRIED_FISH", 0, 1))))
                .isEqualTo(1);
    }
    @Test
    void gdd6_3_anItemBelongsToTheBagCoveringItsAnchorNotToEveryBagItTouches() {
        List<PlacedBag> bags = List.of(STARTER_AT_ORIGIN, bag("bag00002", "RICH_CASH_SUITCASE", 4, 0));
        PlacedItem piggyAnchoredInTheStarterReachingIntoTheSuitcase = placed("piggy001", "PIGGY_BANK", 3, 1);
        PlacedItem first = placed("fish0001", "DRIED_FISH", 5, 0);
        PlacedItem second = placed("fish0002", "DRIED_FISH", 5, 1);
        assertThat(ShopGoldEffects.shopStart(loadout(bags, piggyAnchoredInTheStarterReachingIntoTheSuitcase, first, second)))
                .as("piggy +1 only; the suitcase holds 2 items")
                .isEqualTo(1);
        assertThat(ShopGoldEffects.shopStart(loadout(bags, piggyAnchoredInTheStarterReachingIntoTheSuitcase, first, second,
                placed("fish0003", "DRIED_FISH", 4, 0))))
                .as("piggy +1, suitcase +1 with 3 items")
                .isEqualTo(2);
    }
    @Test
    void gdd5_6_tycoonBelugaEarnsThreeGoldAtShopStart() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN), placed("tycoon01", "TYCOON_BELUGA", 0, 0));
        assertThat(ShopGoldEffects.shopStart(loadout)).isEqualTo(3);
        assertThat(ShopGoldEffects.shopEnd(loadout)).isZero();
    }
    @Test
    void gdd2_5_shopRoll_eachFourLeafCloverInTheGridAddsOneHundredPermilleToTheOnSaleBonus() {
        assertThat(ShopGoldEffects.onSaleBonus(loadout(List.of(STARTER_AT_ORIGIN)))).isEqualTo(new Permille(0));
        assertThat(ShopGoldEffects.onSaleBonus(loadout(List.of(STARTER_AT_ORIGIN), placed("clover01", "FOUR_LEAF_CLOVER", 0, 0))))
                .isEqualTo(new Permille(100));
        assertThat(ShopGoldEffects.onSaleBonus(loadout(List.of(STARTER_AT_ORIGIN),
                placed("clover01", "FOUR_LEAF_CLOVER", 0, 0), placed("clover02", "FOUR_LEAF_CLOVER", 1, 0))))
                .isEqualTo(new Permille(200));
    }
    @Test
    void gdd2_5_shopRoll_aCloverEarnsNoGoldAndGoldItemsGiveNoOnSaleBonus() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN), placed("clover01", "FOUR_LEAF_CLOVER", 2, 0),
                placed("beluga01", "BELUGA", 2, 2), placed("piggy001", "PIGGY_BANK", 0, 1));
        assertThat(ShopGoldEffects.shopStart(loadout)).isEqualTo(1);
        assertThat(ShopGoldEffects.shopEnd(loadout)).isEqualTo(1);
        assertThat(ShopGoldEffects.onSaleBonus(loadout)).isEqualTo(new Permille(100));
    }
    @Test
    void gdd2_5_anEmptyBackpackEarnsNoShopGold() {
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN));
        assertThat(ShopGoldEffects.shopStart(loadout)).isZero();
        assertThat(ShopGoldEffects.shopEnd(loadout)).isZero();
    }
    @Test
    void gdd6_3_aBattleOnlyConditionUnderAShopTriggerIsRejectedInsteadOfGuessed() {
        Item piggy = LayoutFixtures.item("PIGGY_BANK");
        Effect chanceGold = new Effect(new Trigger.ShopStart(), List.of(new Condition.Chance(new Permille(500))), Optional.empty(),
                List.of(new Action.Gold(1)));
        Item gambler = new Item(piggy.code(), piggy.name(), piggy.tags(), piggy.rarity(), piggy.classPool(), piggy.price(),
                piggy.shopEligible(), piggy.sellRefund(), piggy.cells(), piggy.starSlots(), piggy.cooldown(), piggy.staminaCost(),
                piggy.critBonus(), List.of(chanceGold));
        Loadout loadout = loadout(List.of(STARTER_AT_ORIGIN), new PlacedItem(new InstanceId("gambler1"), gambler, Rotation.R0, new Cell(0, 0)));
        assertThatThrownBy(() -> ShopGoldEffects.shopStart(loadout)).isInstanceOf(UnsupportedOperationException.class);
    }
    private static PlacedBag bag(String id, String code, int x, int y) {
        return new PlacedBag(new InstanceId(id), LayoutFixtures.bag(code), Rotation.R0, new Cell(x, y));
    }
    private static Loadout loadout(List<PlacedBag> bags, PlacedItem... items) {
        return Loadout.of(ClassCode.RICH, new Hp(25), bags, List.of(items));
    }
}
