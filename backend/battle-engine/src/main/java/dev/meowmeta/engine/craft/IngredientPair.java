package dev.meowmeta.engine.craft;

import dev.meowmeta.engine.layout.InstanceId;

/** The primary (Nguyên Liệu 1) and secondary ingredient of one recipe line; also the key of a crafting lock. */
public record IngredientPair(InstanceId primary, InstanceId secondary) {
}
