package dev.meowmeta.server.web;
import java.util.regex.Pattern;
/** The {@code Idempotency-Key} header of {@code docs/API_CONTRACT.yaml}: 8 to 128 characters of {@code [A-Za-z0-9_-]}. */
public record IdempotencyKey(String value) {
    private static final Pattern CONTRACT_PATTERN = Pattern.compile("[A-Za-z0-9_-]{8,128}");
    public IdempotencyKey {
        if (value == null || !CONTRACT_PATTERN.matcher(value).matches()) {
            throw new IllegalArgumentException("Idempotency-Key must be 8-128 characters of [A-Za-z0-9_-]");
        }
    }
}
