package dev.meowmeta.server.battle;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
/** {@code BattleId} in {@code docs/API_CONTRACT.yaml}: a canonical UUID. */
public record BattleId(UUID value) {
    public BattleId {
        Objects.requireNonNull(value, "value");
    }
    public static BattleId random() {
        return new BattleId(UUID.randomUUID());
    }
    public static BattleId of(String text) {
        UUID parsed = UUID.fromString(text);
        if (!parsed.toString().equals(text.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("BattleId must be a canonical UUID: " + text);
        }
        return new BattleId(parsed);
    }
    @Override
    public String toString() {
        return value.toString();
    }
}
