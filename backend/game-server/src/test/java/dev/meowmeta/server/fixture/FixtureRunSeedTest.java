package dev.meowmeta.server.fixture;
import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
class FixtureRunSeedTest {
    @Test
    void theFixtureSeedHashIsFnv1a64OnItsPublishedTestVectors() {
        assertThat(FixtureRunSeed.fnv1a64("")).isEqualTo(0xcbf29ce484222325L);
        assertThat(FixtureRunSeed.fnv1a64("a")).isEqualTo(0xaf63dc4c8601ec8cL);
        assertThat(FixtureRunSeed.fnv1a64("foobar")).isEqualTo(0x85944171f73967e8L);
    }
}
