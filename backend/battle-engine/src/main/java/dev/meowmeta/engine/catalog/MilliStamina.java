package dev.meowmeta.engine.catalog;

/** Stamina in thousandths of a point; the hero cap is 5000. */
public record MilliStamina(int value) {
    public MilliStamina {
        if (value < 0) {
            throw new IllegalArgumentException("MilliStamina must be non-negative: " + value);
        }
    }

    public MilliStamina plus(MilliStamina other) {
        return new MilliStamina(value + other.value);
    }

    public MilliStamina minus(MilliStamina other) {
        return new MilliStamina(value - other.value);
    }
}
