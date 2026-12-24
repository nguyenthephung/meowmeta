package dev.meowmeta.engine.rng;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SeededRngTest {
    @Test
    void gdd61_splitMix64MatchesTheReferenceSequenceForSeedZero() {
        SeededRng rng = new SeededRng(0L);

        assertThat(rng.next()).isEqualTo(0xE220A8397B1DCDAFL);
        assertThat(rng.next()).isEqualTo(0x6E789E6AA1B965F4L);
        assertThat(rng.next()).isEqualTo(0x06C45D188009454FL);
    }

    @Test
    void gdd61_splitMix64OutputsAreReadAsUnsignedSixtyFourBitIntegers() {
        SeededRng rng = new SeededRng(1_234_567L);

        assertThat(Long.toUnsignedString(rng.next())).isEqualTo("6457827717110365317");
        assertThat(Long.toUnsignedString(rng.next())).isEqualTo("3203168211198807973");
        assertThat(Long.toUnsignedString(rng.next())).isEqualTo("9817491932198370423");
    }

    @Test
    void gdd61_belowMapsADrawWithUnsignedRemainder() {
        long thirdDraw = 0x06C45D188009454FL;
        long signedNegativeDraw = 0xE220A8397B1DCDAFL;
        SeededRng rng = new SeededRng(0L);

        assertThat(rng.below(1_000)).isEqualTo(Long.remainderUnsigned(signedNegativeDraw, 1_000));
        assertThat(rng.below(7)).isEqualTo(Long.remainderUnsigned(0x6E789E6AA1B965F4L, 7));
        assertThat(rng.below(1_000)).isEqualTo(Long.remainderUnsigned(thirdDraw, 1_000));
        assertThat(signedNegativeDraw % 1_000).isNegative();
    }
}
