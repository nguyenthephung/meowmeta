package dev.meowmeta.engine.layout;

import java.util.regex.Pattern;

/** Server-assigned id of one owned item; same pattern as {@code InstanceId} in {@code docs/API_CONTRACT.yaml}. */
public record InstanceId(String value) {
    private static final Pattern CONTRACT_PATTERN = Pattern.compile("[a-z0-9]{8,32}");

    public InstanceId {
        if (!CONTRACT_PATTERN.matcher(value).matches()) {
            throw new IllegalArgumentException("InstanceId must match [a-z0-9]{8,32}: " + value);
        }
    }

    @Override
    public String toString() {
        return value;
    }
}
