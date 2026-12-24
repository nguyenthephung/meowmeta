package dev.meowmeta.engine.event;

/** Hero hit points; same range as {@code Hp} in {@code docs/API_CONTRACT.yaml}. */
public record Hp(int value) {
    public static final int MAX = 9_999;

    public Hp {
        if (value < 0 || value > MAX) {
            throw new IllegalArgumentException("Hp must be in 0.." + MAX + ": " + value);
        }
    }
}
