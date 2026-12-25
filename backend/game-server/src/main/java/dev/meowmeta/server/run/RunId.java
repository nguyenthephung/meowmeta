package dev.meowmeta.server.run;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
/** {@code RunId} in {@code docs/API_CONTRACT.yaml}: a canonical UUID. */
public record RunId(UUID value) {
    public RunId {
        Objects.requireNonNull(value, "value");
    }
    public static RunId random() {
        return new RunId(UUID.randomUUID());
    }
    public static RunId of(String text) {
        UUID parsed = UUID.fromString(text);
        if (!parsed.toString().equals(text.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("RunId must be a canonical UUID: " + text);
        }
        return new RunId(parsed);
    }
    @Override
    public String toString() {
        return value.toString();
    }
}
