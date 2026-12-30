package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
class RoundAdvanceIntegrationTest extends BattleIntegrationTest {
    private static final int ROUND_2_BASE = 8;
    @Autowired
    private ShopRoller roller;
    @Test
    void t0b_stm1_gdd1_2_round2GoldIsTheLeftoverGoldPlusBaseEightAndInterestOnTheLeftover() {
        String runId = createRun("CHAOS");
        rows(runId).gold(5);
        fightOk(runId);
        JsonNode after = run(runId);
        assertThat(after.get("round").asInt()).isEqualTo(2);
        assertThat(after.get("phase").asString()).isEqualTo("SHOP");
        assertThat(after.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(after.get("gold").asInt()).isEqualTo(5 + ROUND_2_BASE + 1);
        JsonNode lastIncome = after.get("economy").get("lastIncome");
        assertThat(List.of(lastIncome.get("base").asInt(), lastIncome.get("interest").asInt(), lastIncome.get("streak").asInt()))
                .containsExactly(ROUND_2_BASE, 1, 0);
        assertThat(after.get("shop").get("freeRolls").asInt()).isZero();
        JsonNode economy = after.get("economy");
        assertThat(economy.get("winStreak").asInt() + economy.get("lossStreak").asInt()).isLessThanOrEqualTo(1);
    }
    @Test
    void t4_t0b_gdd2_5_aRichRunAddsBelugaShopEndAndPiggyBankAndCashSuitcaseShopStartGoldButNothingFromItsStorageBox() {
        String runId = createRun("RICH");
        rows(runId).gold(3)
                .gridItem("piggy001", "PIGGY_BANK", 4, 4, 0)
                .storedItem("piggy002", "PIGGY_BANK")
                .storedItem("beluga02", "BELUGA");
        assertThat(run(runId).get("backpack").get("recipeLinks")).isEmpty();
        fightOk(runId);
        int belugaShopEnd = 1;
        int interestOnFourHeld = 0;
        int piggyBankShopStart = 1;
        int cashSuitcaseWithBelugaAndCloverShopStart = 1;
        JsonNode after = run(runId);
        assertThat(after.get("gold").asInt()).isEqualTo(
                3 + belugaShopEnd + ROUND_2_BASE + interestOnFourHeld + piggyBankShopStart + cashSuitcaseWithBelugaAndCloverShopStart);
        assertThat(after.get("economy").get("lastIncome").get("interest").asInt()).isEqualTo(interestOnFourHeld);
    }
    @Test
    void t4_t0b_gdd2_5_shopEndRunsBeforeTheAutoCraftAndInterestAndShopStartRunsOnTheCraftedBackpack() {
        String runId = createRun("RICH");
        rows(runId).gold(4).withoutItems()
                .gridItem("beluga01", "BELUGA", 2, 2, 0)
                .gridItem("piggy001", "PIGGY_BANK", 3, 2, 0);
        fightOk(runId);
        int belugaShopEnd = 1;
        int interestOnFiveHeld = 1;
        int tycoonBelugaShopStart = 3;
        assertThat(run(runId).get("gold").asInt()).isEqualTo(4 + belugaShopEnd + ROUND_2_BASE + interestOnFiveHeld + tycoonBelugaShopStart);
    }
    @Test
    void t4_gdd2_5_theNewRoundShopKeepsTheReservedSlotAndRedrawsTheOthersFromSubSeedShopRound2Zero() {
        String runId = createRun("CHAOS");
        long seed = 31_337L;
        rows(runId).seed(seed).offer(2, "EL_GATO", true, true).emptySlot(0);
        mutateOk(runId, "shop/roll", "");
        fightOk(runId);
        JsonNode slots = run(runId).get("shop").get("slots");
        JsonNode reserved = slots.get(2);
        assertThat(reserved.get("reserved").asBoolean()).isTrue();
        assertThat(reserved.get("offer").get("itemCode").asString()).isEqualTo("EL_GATO");
        assertThat(reserved.get("offer").get("onSale").asBoolean()).isTrue();
        List<ShopOffer> opening = roller.open(ClassCode.CHAOS, new Round(2), new RunSeed(seed), new Permille(0)).stream().map(slot -> slot.offer().orElseThrow()).toList();
        int[] redrawnSlots = {0, 1, 3, 4};
        for (int draw = 0; draw < redrawnSlots.length; draw++) {
            JsonNode slot = slots.get(redrawnSlots[draw]);
            ShopOffer expected = opening.get(draw);
            assertThat(slot.get("reserved").asBoolean()).isFalse();
            assertThat(slot.get("offer").get("itemCode").asString()).isEqualTo(expected.itemCode().value());
            assertThat(slot.get("offer").get("price").asInt()).isEqualTo(expected.price());
            assertThat(slot.get("offer").get("onSale").asBoolean()).isEqualTo(expected.onSale());
        }
        assertThat(jdbc.sql("SELECT shop_rolls FROM runs WHERE run_id = ?::uuid").param(runId).query(Integer.class).single()).isZero();
    }
}
