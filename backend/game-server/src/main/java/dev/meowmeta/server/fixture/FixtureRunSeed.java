package dev.meowmeta.server.fixture;
import dev.meowmeta.server.api.CreateFixtureRunRequest;
import dev.meowmeta.server.run.RunSeed;
import java.nio.charset.StandardCharsets;
final class FixtureRunSeed {
    private static final long FNV_OFFSET_BASIS = 0xcbf29ce484222325L;
    private static final long FNV_PRIME = 0x100000001b3L;
    private FixtureRunSeed() {
    }
    /**
     * The run seed of a fixture request: FNV-1a 64 over the UTF-8 bytes of
     * {@code classCode=<C>|round=<R>|trophies=<T>|hearts=<H>|subclassCode=<S>}, with {@code <S>} empty when absent,
     * so equal requests open equal shops.
     */
    static RunSeed of(CreateFixtureRunRequest request) {
        return new RunSeed(fnv1a64("classCode=" + request.classCode()
                + "|round=" + request.round()
                + "|trophies=" + request.trophies()
                + "|hearts=" + request.hearts()
                + "|subclassCode=" + (request.subclassCode() == null ? "" : request.subclassCode())));
    }
    static long fnv1a64(String text) {
        long hash = FNV_OFFSET_BASIS;
        for (byte octet : text.getBytes(StandardCharsets.UTF_8)) {
            hash = (hash ^ (octet & 0xff)) * FNV_PRIME;
        }
        return hash;
    }
}
