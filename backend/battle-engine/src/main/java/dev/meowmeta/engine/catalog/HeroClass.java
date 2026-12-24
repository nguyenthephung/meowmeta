package dev.meowmeta.engine.catalog;

import java.util.List;

public record HeroClass(ClassCode code, LocalizedName name, ItemCode starterBag, List<ItemCode> starterItems) {
    public HeroClass {
        starterItems = List.copyOf(starterItems);
    }
}
