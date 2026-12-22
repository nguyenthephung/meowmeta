package dev.meowmeta.engine.catalog;

/** Duration in milliseconds. */
public record Millis(int value) {
    public Millis {
        if (value < 0) {
            throw new IllegalArgumentException("Millis must be non-negative: " + value);
        }
    }
}
