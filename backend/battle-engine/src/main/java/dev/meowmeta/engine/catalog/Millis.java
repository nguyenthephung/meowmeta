package dev.meowmeta.engine.catalog;

/** Duration in milliseconds. */
public record Millis(int value) {
    public Millis {
        if (value < 0) {
            throw new IllegalArgumentException("Millis must be non-negative: " + value);
        }
    }

    public Millis plus(Millis other) {
        return new Millis(value + other.value);
    }

    public Millis minus(Millis other) {
        return new Millis(value - other.value);
    }
}
