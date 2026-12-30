package dev.meowmeta.engine.layout;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.StarSlot;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.grid.Cell;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

class StarProperties {
    record ExpectedLink(InstanceId source, InstanceId target, List<Tag> matchedTags) {
    }

    @Property
    void p5_solvingIsIndependentOfRepetitionAndInsertionOrder(@ForAll("layouts") Layout layout) {
        Layout reversed = layout;
        for (PlacedItem item : layout.items()) {
            reversed = reversed.remove(item);
        }
        for (PlacedItem item : layout.items().reversed()) {
            reversed = reversed.place(item);
        }

        StarMatrix first = StarSolver.solve(layout);

        assertThat(StarSolver.solve(layout)).isEqualTo(first);
        assertThat(StarSolver.solve(reversed)).isEqualTo(first);
    }

    @Property
    void p5_eachSourceLinksEachTargetOnceWithTheUnionOfMatchedTags(@ForAll("layouts") Layout layout) {
        List<ExpectedLink> actual = StarSolver.solve(layout).links().stream()
                .map(link -> new ExpectedLink(link.source().id(), link.target().id(), link.matchedTags()))
                .toList();

        assertThat(actual).doesNotHaveDuplicates().containsExactlyInAnyOrderElementsOf(bruteForceLinks(layout));
    }

    @Property
    void p5_eachTargetReceivesEachStarTagAtMostOnce(@ForAll("layouts") Layout layout) {
        StarMatrix stars = StarSolver.solve(layout);
        for (PlacedItem source : layout.items()) {
            for (Tag tag : Tag.values()) {
                assertThat(stars.targetsFrom(source.id(), tag)).doesNotHaveDuplicates()
                        .allMatch(target -> target.item().tags().contains(tag));
            }
        }
    }

    @Provide
    Arbitrary<Layout> layouts() {
        return LayoutArbitraries.layouts(LayoutFixtures.CATALOG.items(), 24);
    }

    private static List<ExpectedLink> bruteForceLinks(Layout layout) {
        List<ExpectedLink> expected = new ArrayList<>();
        for (PlacedItem source : layout.items()) {
            for (PlacedItem target : layout.items()) {
                Set<Cell> targetCells = new HashSet<>(target.placement().cells());
                EnumSet<Tag> matched = EnumSet.noneOf(Tag.class);
                for (StarSlot star : source.item().starSlots()) {
                    Cell cell = source.placement().toGrid(star.offset());
                    if (target != source && layout.backpack().isOpen(cell) && targetCells.contains(cell)) {
                        star.accepts().stream().filter(target.item().tags()::contains).forEach(matched::add);
                    }
                }
                if (!matched.isEmpty()) {
                    expected.add(new ExpectedLink(source.id(), target.id(), List.copyOf(matched)));
                }
            }
        }
        return expected;
    }
}
