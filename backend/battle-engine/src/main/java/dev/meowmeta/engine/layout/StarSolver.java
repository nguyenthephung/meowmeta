package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.catalog.StarSlot;
import dev.meowmeta.engine.catalog.Tag;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Resolves A1 tag-matched star slots, carried through each item's rotation, into a {@link StarMatrix}. */
public final class StarSolver {
    private StarSolver() {
    }

    public static StarMatrix solve(Layout layout) {
        List<StarLink> links = new ArrayList<>();
        for (PlacedItem source : layout.items().stream().sorted(Layout.BY_ANCHOR).toList()) {
            matchedTagsByTarget(layout, source).forEach((target, tags) -> links.add(new StarLink(source, target, List.copyOf(tags))));
        }
        return new StarMatrix(links);
    }

    private static Map<PlacedItem, EnumSet<Tag>> matchedTagsByTarget(Layout layout, PlacedItem source) {
        Map<PlacedItem, EnumSet<Tag>> matched = new TreeMap<>(Layout.BY_ANCHOR);
        for (StarSlot star : source.item().starSlots()) {
            layout.occupant(source.placement().toGrid(star.offset())).ifPresent(target -> star.accepts().stream()
                    .filter(target.item().tags()::contains)
                    .forEach(tag -> matched.computeIfAbsent(target, ignored -> EnumSet.noneOf(Tag.class)).add(tag)));
        }
        return matched;
    }
}
