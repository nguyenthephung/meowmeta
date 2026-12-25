package dev.meowmeta.server.run;
import dev.meowmeta.engine.rng.SeededRng;
/** GDD 1.3: the 64-bit seed every server-side random decision of a run derives from. */
public record RunSeed(long value) {
    public enum Domain {
        SHOP(1),
        MATCHMAKING(2),
        BATTLE(3);
        private final long code;
        Domain(long code) {
            this.code = code;
        }
    }
    /** GDD 1.3 {@code subSeed(domain, round, n)}: first draw of {@code SeededRng(runSeed XOR (domain x 2^48 + round x 2^32 + n))}. */
    public long subSeed(Domain domain, Round round, int n) {
        if (n < 0) {
            throw new IllegalArgumentException("subSeed n must be non-negative: " + n);
        }
        long tag = (domain.code << 48) + ((long) round.value() << 32) + n;
        return new SeededRng(value ^ tag).next();
    }
}
