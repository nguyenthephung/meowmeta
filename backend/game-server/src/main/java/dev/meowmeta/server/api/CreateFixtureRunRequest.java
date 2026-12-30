package dev.meowmeta.server.api;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.SubclassCode;
import java.util.Objects;
import java.util.Optional;
/** {@code CreateFixtureRunRequest} in {@code docs/API_CONTRACT.yaml}; the cross-field rules are checked by the fixture route. */
public record CreateFixtureRunRequest(ClassCode classCode, Integer round, Integer trophies, Integer hearts, String subclassCode) {
    public CreateFixtureRunRequest {
        Objects.requireNonNull(classCode, "classCode is required");
        requireWithin("round", round, 1, 18);
        requireWithin("trophies", trophies, 0, 10);
        requireWithin("hearts", hearts, 1, 5);
        if (subclassCode != null) {
            new SubclassCode(subclassCode);
        }
    }
    public Optional<SubclassCode> subclass() {
        return Optional.ofNullable(subclassCode).map(SubclassCode::new);
    }
    private static void requireWithin(String field, Integer value, int min, int max) {
        Objects.requireNonNull(value, field + " is required");
        if (value < min || value > max) {
            throw new IllegalArgumentException(field + " must be " + min + ".." + max + ": " + value);
        }
    }
}
