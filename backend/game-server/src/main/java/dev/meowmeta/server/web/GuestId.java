package dev.meowmeta.server.web;

import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/** Optional {@code X-Guest-Id} header of {@code docs/API_CONTRACT.yaml}: a canonical UUID. */
public record GuestId(UUID value) {
    public static final String HEADER = "X-Guest-Id";

    public GuestId {
        Objects.requireNonNull(value, "value");
    }

    public static GuestId of(String text) {
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException(HEADER + " must be a canonical UUID");
        }
        UUID parsed = UUID.fromString(text);
        if (!parsed.toString().equals(text.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException(HEADER + " must be a canonical UUID: " + text);
        }
        return new GuestId(parsed);
    }

    public static Optional<GuestId> parseOptional(String text) {
        if (text == null || text.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(of(text));
        } catch (IllegalArgumentException ignored) {
            return Optional.empty();
        }
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
