package dev.meowmeta.server.analytics;

import com.fasterxml.jackson.annotation.JsonValue;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.battle.BattleId;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSnapshot;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * {@code BattleRecorded} v1 event ({@code docs/events/battle-recorded.v1.schema.json}, GDD 7.3).
 */
public record BattleRecorded(
        int schemaVersion,
        BattleId battleId,
        RunId runId,
        Round round,
        ClassCode classCode,
        SubclassLabel subclassCode,
        List<ItemCode> craftedItemCodes,
        BattleOutcome outcome,
        BattleReplay.Opponent.Kind opponentKind,
        Instant recordedAt) {
    public static final int SCHEMA_VERSION = 1;
    public static final String TOPIC = "meowmeta.battle-recorded.v1";
    private static final int MAX_CRAFTED_ITEMS = 26;

    public sealed interface SubclassLabel {
        String wireValue();

        record None() implements SubclassLabel {
            public static final None INSTANCE = new None();

            @Override
            public String wireValue() {
                return "NONE";
            }
        }

        record Selected(SubclassCode code) implements SubclassLabel {
            public Selected {
                Objects.requireNonNull(code, "code");
            }

            @Override
            public String wireValue() {
                return code.value();
            }
        }

        static SubclassLabel of(Optional<SubclassCode> subclass) {
            return subclass.<SubclassLabel>map(Selected::new).orElse(None.INSTANCE);
        }
    }

    private record WirePayload(
            int schemaVersion,
            String battleId,
            String runId,
            int round,
            ClassCode classCode,
            String subclassCode,
            List<String> craftedItemCodes,
            BattleOutcome outcome,
            BattleReplay.Opponent.Kind opponentKind,
            String recordedAt) {
    }

    public BattleRecorded {
        if (schemaVersion != SCHEMA_VERSION) {
            throw new IllegalArgumentException("schemaVersion must be " + SCHEMA_VERSION + ": " + schemaVersion);
        }
        Objects.requireNonNull(battleId, "battleId");
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(round, "round");
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(subclassCode, "subclassCode");
        Objects.requireNonNull(craftedItemCodes, "craftedItemCodes");
        Objects.requireNonNull(outcome, "outcome");
        Objects.requireNonNull(opponentKind, "opponentKind");
        Objects.requireNonNull(recordedAt, "recordedAt");
        craftedItemCodes = List.copyOf(craftedItemCodes);
        if (craftedItemCodes.size() > MAX_CRAFTED_ITEMS) {
            throw new IllegalArgumentException("craftedItemCodes cannot exceed " + MAX_CRAFTED_ITEMS + ": " + craftedItemCodes.size());
        }
        for (int index = 1; index < craftedItemCodes.size(); index++) {
            ItemCode previous = craftedItemCodes.get(index - 1);
            ItemCode current = craftedItemCodes.get(index);
            if (previous.value().compareTo(current.value()) >= 0) {
                throw new IllegalArgumentException("craftedItemCodes must be distinct and sorted: " + craftedItemCodes);
            }
        }
    }

    /**
     * Builds the v1 event from the player's FIGHT-time loadout ({@code fighting}, before post-battle auto-craft — GDD 7.3 Q3).
     */
    public static BattleRecorded of(
            BattleId battleId,
            RunSnapshot fighting,
            BattleOutcome outcome,
            BattleReplay.Opponent.Kind opponentKind,
            Catalog catalog,
            Instant recordedAt) {
        Run run = fighting.run();
        SubclassLabel subclassLabel = validateSubclass(run.classCode(), run.subclass(), catalog);
        Set<ItemCode> craftedResults = catalog.recipes().stream()
                .map(Recipe::result)
                .collect(Collectors.toSet());
        List<ItemCode> craftedItemCodes = fighting.inventory().stream()
                .filter(piece -> piece.kind() == OwnedPiece.Kind.ITEM)
                .filter(piece -> piece.location() instanceof OwnedPiece.Location.Grid)
                .map(OwnedPiece::code)
                .filter(craftedResults::contains)
                .distinct()
                .sorted(Comparator.comparing(ItemCode::value))
                .toList();
        return new BattleRecorded(
                SCHEMA_VERSION,
                battleId,
                run.runId(),
                run.round(),
                run.classCode(),
                subclassLabel,
                craftedItemCodes,
                outcome,
                opponentKind,
                recordedAt);
    }

    @JsonValue
    WirePayload toWire() {
        return new WirePayload(
                schemaVersion,
                battleId.toString(),
                runId.toString(),
                round.value(),
                classCode,
                subclassCode.wireValue(),
                craftedItemCodes.stream().map(ItemCode::value).toList(),
                outcome,
                opponentKind,
                recordedAt.toString());
    }

    private static SubclassLabel validateSubclass(ClassCode classCode, Optional<SubclassCode> subclass, Catalog catalog) {
        if (subclass.isEmpty()) {
            return SubclassLabel.None.INSTANCE;
        }
        SubclassCode code = subclass.get();
        boolean validForClass = catalog.subclasses().stream()
                .anyMatch(entry -> entry.code().equals(code) && entry.classCode() == classCode);
        if (!validForClass) {
            throw new IllegalArgumentException("subclass " + code + " does not belong to class " + classCode);
        }
        return new SubclassLabel.Selected(code);
    }
}
