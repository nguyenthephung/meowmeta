package dev.meowmeta.engine.craft;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.fullGrid;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static dev.meowmeta.engine.layout.LayoutFixtures.layout;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.RecipeCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedItem;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

class RecipeCrafterTest {
    private static final RecipeCrafter CRAFTER = new RecipeCrafter(CATALOG);
    private static final RecipeCode POP_CAT_FLAMETHROWER = new RecipeCode("POP_CAT_FLAMETHROWER");
    private static final RecipeCode TYCOON_BELUGA = new RecipeCode("TYCOON_BELUGA");
    private static final InstanceId CRAFTED = new InstanceId("crafted1");

    @Test
    void d2_twoPopCatsSharingOneChiliGiveGoldToSmallerAnchorAndBlueToTheOther() {
        Layout before = layout(fullGrid(),
                placed("popcatb1", "POP_CAT", 4, 2),
                placed("chili001", "BIRD_EYE_CHILI", 3, 2),
                placed("popcata1", "POP_CAT", 2, 2));

        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids());

        assertThat(outcome.lines()).containsExactly(
                line(POP_CAT_FLAMETHROWER, "popcata1", "chili001", LineColor.GOLD, false),
                line(POP_CAT_FLAMETHROWER, "popcatb1", "chili001", LineColor.BLUE, false));
        assertThat(outcome.layout().items()).containsExactlyInAnyOrder(
                placed("popcatb1", "POP_CAT", 4, 2),
                new PlacedItem(CRAFTED, item("POP_CAT_FLAMETHROWER"), Rotation.R0, new Cell(2, 2)));
    }

    @Test
    void d2_primaryOrderIsAnchorRowBeforeColumn() {
        Layout before = layout(fullGrid(),
                placed("popcata1", "POP_CAT", 2, 2),
                placed("chili001", "BIRD_EYE_CHILI", 3, 2),
                placed("popcatb1", "POP_CAT", 4, 1));

        assertThat(CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids()).lines()).containsExactly(
                line(POP_CAT_FLAMETHROWER, "popcatb1", "chili001", LineColor.GOLD, false),
                line(POP_CAT_FLAMETHROWER, "popcata1", "chili001", LineColor.BLUE, false));
    }

    @Test
    void d2_samePrimaryAndRecipeTieBreaksOnSecondaryAnchor() {
        Layout before = layout(fullGrid(),
                placed("popcat01", "POP_CAT", 3, 2),
                placed("chililow", "BIRD_EYE_CHILI", 2, 3),
                placed("chilitop", "BIRD_EYE_CHILI", 4, 2));

        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids());

        assertThat(outcome.lines()).containsExactly(
                line(POP_CAT_FLAMETHROWER, "popcat01", "chilitop", LineColor.GOLD, false),
                line(POP_CAT_FLAMETHROWER, "popcat01", "chililow", LineColor.BLUE, false));
        assertThat(outcome.layout().items()).extracting(PlacedItem::id)
                .containsExactlyInAnyOrder(new InstanceId("chililow"), CRAFTED);
    }

    @Test
    void d2_belugaAndPiggyBankYieldTwoByOneTycoonAtBelugaAnchor() {
        Layout before = layout(fullGrid(), placed("beluga01", "BELUGA", 2, 2), placed("piggy001", "PIGGY_BANK", 2, 3));

        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids());

        assertThat(outcome.lines()).containsExactly(line(TYCOON_BELUGA, "beluga01", "piggy001", LineColor.GOLD, false));
        assertThat(outcome.layout().items()).containsExactly(
                new PlacedItem(CRAFTED, item("TYCOON_BELUGA"), Rotation.R0, new Cell(2, 2)));
        assertThat(outcome.storage()).isEqualTo(StorageBox.empty());
    }

    @Test
    void d2_resultInheritsPrimaryRotation() {
        Layout before = layout(fullGrid(), placed("beluga01", "BELUGA", Rotation.R90, 2, 2), placed("piggy001", "PIGGY_BANK", 3, 2));

        assertThat(CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids()).layout().items()).containsExactly(
                new PlacedItem(CRAFTED, item("TYCOON_BELUGA"), Rotation.R90, new Cell(2, 2)));
    }

    @Test
    void d2_resultThatDoesNotFitAtPrimaryAnchorGoesToStorage() {
        Layout before = layout(fullGrid(),
                placed("beluga01", "BELUGA", 2, 2),
                placed("piggy001", "PIGGY_BANK", 2, 3),
                placed("huhcat01", "HUH_CAT", 3, 2));

        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids());

        assertThat(outcome.lines()).containsExactly(line(TYCOON_BELUGA, "beluga01", "piggy001", LineColor.GOLD, false));
        assertThat(outcome.layout().items()).containsExactly(placed("huhcat01", "HUH_CAT", 3, 2));
        assertThat(outcome.storage().entries()).containsExactly(new StoredItem(CRAFTED, item("TYCOON_BELUGA")));
    }

    @Test
    void d2_resultWithNoRoomAndFullStorageLeavesThePairBlue() {
        Layout before = layout(fullGrid(),
                placed("beluga01", "BELUGA", 2, 2),
                placed("piggy001", "PIGGY_BANK", 2, 3),
                placed("huhcat01", "HUH_CAT", 3, 2));
        StorageBox full = fullStorage();

        CraftOutcome outcome = CRAFTER.craft(before, full, Set.of(), ids());

        assertThat(outcome.lines()).containsExactly(line(TYCOON_BELUGA, "beluga01", "piggy001", LineColor.BLUE, false));
        assertThat(outcome.layout().items()).isEqualTo(before.items());
        assertThat(outcome.storage()).isEqualTo(full);
    }

    @Test
    void d2_lockedPairIsSkippedAndFreesItsIngredientsForTheNextPair() {
        Layout before = layout(fullGrid(),
                placed("popcata1", "POP_CAT", 2, 2),
                placed("chili001", "BIRD_EYE_CHILI", 3, 2),
                placed("popcatb1", "POP_CAT", 4, 2));
        IngredientPair locked = new IngredientPair(new InstanceId("popcata1"), new InstanceId("chili001"));

        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(locked), ids());

        assertThat(outcome.lines()).containsExactly(
                line(POP_CAT_FLAMETHROWER, "popcata1", "chili001", LineColor.BLUE, true),
                line(POP_CAT_FLAMETHROWER, "popcatb1", "chili001", LineColor.GOLD, false));
        assertThat(outcome.layout().items()).containsExactlyInAnyOrder(
                placed("popcata1", "POP_CAT", 2, 2),
                new PlacedItem(CRAFTED, item("POP_CAT_FLAMETHROWER"), Rotation.R0, new Cell(4, 2)));
    }

    @Test
    void d2_sandalNextToBothRubyAndTopazFusesOnceByRecipeIndexAndLeavesTheTopazPairBlue() {
        Layout before = layout(fullGrid(),
                placed("topaz001", "TOPAZ_GEM", 4, 2),
                placed("sandal01", "HONEYCOMB_SANDAL", 3, 2),
                placed("ruby0001", "RUBY_GEM", 2, 2));
        CraftOutcome outcome = CRAFTER.craft(before, StorageBox.empty(), Set.of(), ids());
        assertThat(outcome.lines()).containsExactly(
                line(new RecipeCode("SACRED_FLAME_SANDAL"), "sandal01", "ruby0001", LineColor.GOLD, false),
                line(new RecipeCode("LEGENDARY_SANDAL"), "sandal01", "topaz001", LineColor.BLUE, false));
        assertThat(outcome.layout().items()).containsExactlyInAnyOrder(
                placed("topaz001", "TOPAZ_GEM", 4, 2),
                new PlacedItem(CRAFTED, item("SACRED_FLAME_SANDAL"), Rotation.R0, new Cell(3, 2)));
    }

    private static RecipeLine line(RecipeCode recipe, String primary, String secondary, LineColor color, boolean locked) {
        return new RecipeLine(recipe, new IngredientPair(new InstanceId(primary), new InstanceId(secondary)), color, locked);
    }

    private static StorageBox fullStorage() {
        List<StoredEntry> stored = new ArrayList<>();
        for (int index = 1; index <= StorageBox.CAPACITY; index++) {
            stored.add(new StoredItem(new InstanceId("stored%02d".formatted(index)), item("HUH_CAT")));
        }
        return new StorageBox(stored);
    }

    static Supplier<InstanceId> ids() {
        AtomicInteger next = new AtomicInteger();
        return () -> new InstanceId("crafted" + next.incrementAndGet());
    }
}
