package dev.meowmeta.engine.event;

/** Signed milli-stamina actually added or removed; same as {@code StaminaChanged.delta} in {@code docs/API_CONTRACT.yaml}. */
public record MilliStaminaDelta(int value) {
    public MilliStaminaDelta {
        if (value == 0) {
            throw new IllegalArgumentException("MilliStaminaDelta must not be 0");
        }
    }
}
