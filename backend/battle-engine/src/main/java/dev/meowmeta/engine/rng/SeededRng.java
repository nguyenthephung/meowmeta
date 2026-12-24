package dev.meowmeta.engine.rng;

/** GDD 6.1 SplitMix64 battle RNG; every draw is an unsigned 64-bit value and the draw order is part of the determinism contract. */
public final class SeededRng {
    private static final long GOLDEN_GAMMA = 0x9E3779B97F4A7C15L;

    private long state;

    public SeededRng(long battleSeed) {
        this.state = battleSeed;
    }

    public long next() {
        state += GOLDEN_GAMMA;
        long z = state;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        return z ^ (z >>> 31);
    }

    /** One draw mapped to {@code [0, bound)} with {@link Long#remainderUnsigned}. */
    public int below(int bound) {
        if (bound <= 0) {
            throw new IllegalArgumentException("bound must be positive: " + bound);
        }
        return (int) Long.remainderUnsigned(next(), bound);
    }
}
