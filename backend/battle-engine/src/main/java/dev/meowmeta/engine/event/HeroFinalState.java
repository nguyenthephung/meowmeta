package dev.meowmeta.engine.event;
import dev.meowmeta.engine.catalog.MilliStamina;
/** {@code HeroFinalState} in {@code docs/API_CONTRACT.yaml}: one hero after step 6 of the last tick. */
public record HeroFinalState(Hp hp, int block, MilliStamina milliStamina) {
    public HeroFinalState {
        if (block < 0) {
            throw new IllegalArgumentException("HeroFinalState block must be non-negative: " + block);
        }
    }
}
