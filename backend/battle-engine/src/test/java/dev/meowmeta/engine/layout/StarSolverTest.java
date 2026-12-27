package dev.meowmeta.engine.layout;

import static dev.meowmeta.engine.layout.LayoutFixtures.fullGrid;
import static dev.meowmeta.engine.layout.LayoutFixtures.item;
import static dev.meowmeta.engine.layout.LayoutFixtures.layout;
import static dev.meowmeta.engine.layout.LayoutFixtures.openRectangle;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Polyomino;
import dev.meowmeta.engine.grid.Rotation;
import java.util.List;
import org.junit.jupiter.api.Test;

class StarSolverTest {
    private static final InstanceId POP_CAT = new InstanceId("popcat01");

    @Test
    void a1_starMatchesNeighbourCarryingAnAcceptedTag() {
        Layout layout = layout(fullGrid(),
                placed("popcat01", "POP_CAT", 3, 2),
                placed("chili001", "BIRD_EYE_CHILI", 2, 2),
                placed("huhcat01", "HUH_CAT", 4, 3));

        StarMatrix stars = StarSolver.solve(layout);

        assertThat(stars.linksFrom(POP_CAT)).singleElement().satisfies(link -> {
            assertThat(link.target().id()).isEqualTo(new InstanceId("chili001"));
            assertThat(link.matchedTags()).containsExactly(Tag.FOOD);
        });
    }

    @Test
    void largeItemCoveringTwoStarsOfOneSourceCountsAsOneLink() {
        Layout layout = layout(fullGrid(),
                placed("popcat01", "POP_CAT", 3, 2),
                placed("milktea1", "BUBBLE_MILK_TEA", 2, 2));

        assertThat(StarSolver.solve(layout).linksFrom(POP_CAT)).singleElement()
                .satisfies(link -> assertThat(link.target().id()).isEqualTo(new InstanceId("milktea1")));
    }

    @Test
    void d3_starsRotateWithTheirItem() {
        Layout layout = layout(fullGrid(),
                placed("popcat01", "POP_CAT", Rotation.R90, 3, 3),
                placed("chili001", "BIRD_EYE_CHILI", 3, 2),
                placed("fish0001", "DRIED_FISH", 2, 3));

        assertThat(StarSolver.solve(layout).linksFrom(POP_CAT))
                .extracting(link -> link.target().id())
                .containsExactly(new InstanceId("chili001"));
    }

    @Test
    void d3_starsOffGridOrOnLockedCellsAreIgnored() {
        Layout offGrid = layout(fullGrid(), placed("popcat01", "POP_CAT", 0, 0));
        Layout lockedAround = layout(openRectangle(3, 2, 1, 2), placed("popcat01", "POP_CAT", 3, 2));

        assertThat(StarSolver.solve(offGrid).links()).isEmpty();
        assertThat(StarSolver.solve(lockedAround).links()).isEmpty();
    }

    @Test
    void a2_gemAppliesOncePerTargetAndTagEvenWhenTouchingTwoEdges() {
        Item armedArmor = lShaped(item("POT_LID_SHIELD"), List.of(Tag.WEAPON, Tag.ARMOR));
        Layout layout = layout(fullGrid(),
                new PlacedItem(new InstanceId("lshape01"), armedArmor, Rotation.R0, new Cell(2, 2)),
                placed("rubygem1", "RUBY_GEM", 3, 3),
                placed("sandal01", "HONEYCOMB_SANDAL", 4, 3));
        InstanceId ruby = new InstanceId("rubygem1");

        StarMatrix stars = StarSolver.solve(layout);

        assertThat(stars.targetsFrom(ruby, Tag.WEAPON)).extracting(PlacedItem::id)
                .containsExactly(new InstanceId("lshape01"), new InstanceId("sandal01"));
        assertThat(stars.targetsFrom(ruby, Tag.ARMOR)).extracting(PlacedItem::id)
                .containsExactly(new InstanceId("lshape01"));
        assertThat(stars.linksFrom(ruby)).hasSize(2);
    }

    private static Item lShaped(Item base, List<Tag> tags) {
        return new Item(base.code(), base.name(), tags, base.rarity(), base.classPool(), base.price(), base.shopEligible(), base.onSaleEligible(),
                base.sellRefund(), new Polyomino(List.of(new Cell(0, 0), new Cell(1, 0), new Cell(0, 1))), List.of(),
                base.cooldown(), base.staminaCost(), base.critBonus(), base.effects());
    }
}
