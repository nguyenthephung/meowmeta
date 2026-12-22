package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.catalog.Tag;
import java.util.List;

/** One star link from {@code source} to {@code target}; {@code matchedTags} unions every covered star's accepted tags the target carries, in {@link Tag} order. */
public record StarLink(PlacedItem source, PlacedItem target, List<Tag> matchedTags) {
    public StarLink {
        matchedTags = List.copyOf(matchedTags);
        if (source.id().equals(target.id())) {
            throw new IllegalArgumentException("an item cannot star-link itself: " + source.id());
        }
        if (matchedTags.isEmpty()) {
            throw new IllegalArgumentException("a star link needs at least one matched tag");
        }
    }
}
