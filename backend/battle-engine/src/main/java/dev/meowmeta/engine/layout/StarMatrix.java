package dev.meowmeta.engine.layout;

import dev.meowmeta.engine.catalog.Tag;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** All star links of a layout. Each (source, target) pair appears at most once, so a large target never counts twice. */
public record StarMatrix(List<StarLink> links) {
    private record Pair(InstanceId source, InstanceId target) {
    }

    public StarMatrix {
        links = List.copyOf(links);
        Set<Pair> pairs = new HashSet<>();
        for (StarLink link : links) {
            if (!pairs.add(new Pair(link.source().id(), link.target().id()))) {
                throw new IllegalArgumentException("duplicate star link " + link.source().id() + " -> " + link.target().id());
            }
        }
    }

    public List<StarLink> linksFrom(InstanceId source) {
        return links.stream().filter(link -> link.source().id().equals(source)).toList();
    }

    /** A2: targets of {@code source} matched through {@code tag}, each exactly once. */
    public List<PlacedItem> targetsFrom(InstanceId source, Tag tag) {
        return linksFrom(source).stream()
                .filter(link -> link.matchedTags().contains(tag))
                .map(StarLink::target)
                .toList();
    }
}
