package dev.meowmeta.engine.battle;

import static dev.meowmeta.engine.battle.BattleFixtures.bagAt;
import static dev.meowmeta.engine.battle.BattleFixtures.loadout;
import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class EffectInterpreterTest {
    private static final FoodCombo FOOD_COMBO = new FoodCombo(CATALOG.rules().foodCombo());

    @Test
    void gdd63_starTargetCountAtLeastReadsTheSourceStarLinks() {
        PlacedItem piggy = placed("piggy001", "PIGGY_BANK", 1, 1);
        SideRuntime threeLinks = side(BattleFixtures.loadout(1, piggy, placed("fish0001", "DRIED_FISH", 1, 0),
                placed("chili001", "BIRD_EYE_CHILI", 1, 2), placed("mask0001", "MEDICAL_MASK", 2, 2)));
        SideRuntime twoLinks = side(BattleFixtures.loadout(1, piggy, placed("fish0001", "DRIED_FISH", 1, 0), placed("chili001", "BIRD_EYE_CHILI", 1, 2)));
        assertThat(shopStartConditions(threeLinks, new Source.OfItem(piggy))).containsExactly(true, true);
        assertThat(shopStartConditions(twoLinks, new Source.OfItem(piggy))).containsExactly(true, false);
    }

    @Test
    void gdd63_bagItemCountAtLeastCountsItemsWhoseAnchorLiesOnTheBag() {
        var suitcase = bagAt("suitcas1", "RICH_CASH_SUITCASE", 0, 0);
        SideRuntime two = side(loadout(List.of(suitcase), placed("fish0001", "DRIED_FISH", 0, 0), placed("chili001", "BIRD_EYE_CHILI", 1, 0)));
        SideRuntime one = side(loadout(List.of(suitcase), placed("fish0001", "DRIED_FISH", 0, 0)));
        assertThat(shopStartConditions(two, new Source.OfBag(suitcase))).containsExactly(true);
        assertThat(shopStartConditions(one, new Source.OfBag(suitcase))).containsExactly(false);
    }

    @Test
    void gdd63_starEffectAmplifyOfABagScannedAfterTheGranterStillScalesTheStarReceivedValue() {
        SideRuntime side = side(loadout(
                List.of(bagAt("leather1", "LEATHER_POUCH", 0, 0), bagAt("techbag1", "TECH_CHARGER_BACKPACK", 0, 2)),
                placed("bongo001", "BONGO_CAT", 0, 1),
                placed("elgato01", "EL_GATO", 0, 2)));

        assertThat(side.item(new InstanceId("elgato01")).itemSpeed()).isEqualTo(new Permille(1_130));
    }

    @Test
    void gdd63_incomingCritReductionSumsEveryPassiveSourceOfTheHero() {
        SideRuntime side = side(BattleFixtures.loadout(1,
                placed("helmet01", "MOTORBIKE_HELMET", 0, 0), placed("spiked01", "SPIKED_HELMET", 2, 0)));
        assertThat(side.defense().critReduction()).isEqualTo(new Permille(650));
    }

    @Test
    void gdd63_incomingCritReductionIsClampedAtOneThousandPermille() {
        DefenseModifiers defense = new DefenseModifiers();
        defense.addCritReduction(new Permille(700));
        defense.addCritReduction(new Permille(700));
        assertThat(defense.critReduction()).isEqualTo(new Permille(1_000));
    }

    @Test
    void gdd63_negatePoolsAreSharedByTheirStatusesAndDrainedInScanOrderAfterTheReduction() {
        DefenseModifiers defense = new DefenseModifiers();
        defense.addStatusReduction(List.of(StatusType.POISON), new Permille(500));
        defense.addNegatePool(List.of(StatusType.POISON, StatusType.BLIND), 2);
        defense.addNegatePool(List.of(StatusType.POISON), 1);
        assertThat(defense.landingStacks(StatusType.BLIND, 1)).isZero();
        assertThat(defense.landingStacks(StatusType.POISON, 5)).isZero();
        assertThat(defense.landingStacks(StatusType.POISON, 5)).isEqualTo(2);
        assertThat(defense.landingStacks(StatusType.BLIND, 3)).isEqualTo(3);
    }

    private static List<Boolean> shopStartConditions(SideRuntime side, Source source) {
        SeededRng rng = new SeededRng(1L);
        EffectInstance.Key key = new EffectInstance.Key(source.id(), 0, Optional.empty());
        return source.effects().stream()
                .filter(effect -> effect.trigger() instanceof Trigger.ShopStart)
                .map(effect -> effect.conditions().stream().allMatch(condition -> EffectInterpreter.condition(source, condition).holds(rng, side, side, key)))
                .toList();
    }

    private static SideRuntime side(Loadout loadout) {
        return SideRuntime.of(Side.LEFT, loadout, BattleFixtures.RULES);
    }
}
