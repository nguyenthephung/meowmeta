package dev.meowmeta.engine.catalog;

/** Fraction in thousandths: 100 = +10%, 1000 = 100%. */
public record Permille(int value) {
    public Permille {
        if (value < 0) {
            throw new IllegalArgumentException("Permille must be non-negative: " + value);
        }
    }

    public Permille plus(Permille other) {
        return new Permille(Math.addExact(value, other.value));
    }
}
