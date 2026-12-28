package dev.meowmeta.engine.catalog;

/** One {@code catalog/subclasses.json} pick; its relic is an item of {@code items.json} (GDD 3). */
public record Subclass(SubclassCode code, ClassCode classCode, LocalizedName name, ItemCode relic) {
}
