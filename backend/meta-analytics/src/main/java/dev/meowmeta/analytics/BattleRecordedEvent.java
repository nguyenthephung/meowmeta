package dev.meowmeta.analytics;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.SubclassCode;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Validated {@code BattleRecorded} v1 event parsed at the Kafka consumer boundary (GDD 7.3).
 */
public record BattleRecordedEvent(
        BattleId battleId,
        RunId runId,
        int round,
        ClassCode classCode,
        SubclassLabel subclassCode,
        List<ItemCode> craftedItemCodes,
        Outcome outcome,
        OpponentKind opponentKind,
        Instant recordedAt) {
    public static final int SCHEMA_VERSION = 1;
    public static final int MIN_ROUND = 1;
    public static final int MAX_ROUND = 18;
    private static final Pattern CANONICAL_UUID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");

    public record BattleId(String value) {
        public BattleId {
            requireCanonicalUuid("battleId", value);
        }
    }

    public record RunId(String value) {
        public RunId {
            requireCanonicalUuid("runId", value);
        }
    }

    public sealed interface SubclassLabel {
        String labelValue();

        record None() implements SubclassLabel {
            public static final None INSTANCE = new None();

            @Override
            public String labelValue() {
                return "NONE";
            }
        }

        record Selected(SubclassCode code) implements SubclassLabel {
            public Selected {
                Objects.requireNonNull(code, "code");
            }

            @Override
            public String labelValue() {
                return code.value();
            }
        }
    }

    public enum Outcome {
        WIN,
        LOSS,
        DRAW
    }

    public enum OpponentKind {
        GHOST,
        BOT
    }

    public BattleRecordedEvent {
        Objects.requireNonNull(battleId, "battleId");
        Objects.requireNonNull(runId, "runId");
        if (round < MIN_ROUND || round > MAX_ROUND) {
            throw new IllegalArgumentException("round out of range " + MIN_ROUND + ".." + MAX_ROUND + ": " + round);
        }
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(subclassCode, "subclassCode");
        Objects.requireNonNull(craftedItemCodes, "craftedItemCodes");
        Objects.requireNonNull(outcome, "outcome");
        Objects.requireNonNull(opponentKind, "opponentKind");
        Objects.requireNonNull(recordedAt, "recordedAt");
        craftedItemCodes = List.copyOf(craftedItemCodes);
        Set<ItemCode> unique = new HashSet<>();
        for (ItemCode code : craftedItemCodes) {
            Objects.requireNonNull(code, "craftedItemCode");
            if (!unique.add(code)) {
                throw new IllegalArgumentException("duplicate craftedItemCode: " + code);
            }
        }
    }

    private static void requireCanonicalUuid(String field, String value) {
        if (value == null || !CANONICAL_UUID.matcher(value).matches()) {
            throw new IllegalArgumentException(field + " must be a canonical lowercase UUID: " + value);
        }
    }
}
