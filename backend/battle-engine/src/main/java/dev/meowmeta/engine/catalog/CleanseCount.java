package dev.meowmeta.engine.catalog;

public sealed interface CleanseCount {
    record Groups(int count) implements CleanseCount {
    }

    record All() implements CleanseCount {
    }
}
