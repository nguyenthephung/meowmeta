package dev.meowmeta.analytics;

import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.HeroClass;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.catalog.Subclass;
import dev.meowmeta.engine.catalog.SubclassCode;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Strictly validates incoming Kafka JSON payloads against {@code docs/events/battle-recorded.v1.schema.json}
 * and the loaded {@link Catalog}.
 */
@Component
public final class BattleRecordedParser {
    private static final Set<String> REQUIRED_FIELDS = Set.of(
            "schemaVersion",
            "battleId",
            "runId",
            "round",
            "classCode",
            "subclassCode",
            "craftedItemCodes",
            "outcome",
            "opponentKind",
            "recordedAt");
    private static final Pattern UTC_RFC_3339 = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,9})?Z$");
    private static final JsonMapper MAPPER = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .build();

    private final Set<ClassCode> validClasses;
    private final Map<ClassCode, Map<String, SubclassCode>> subclassesByClass;
    private final Map<String, ItemCode> craftedItemsByCode;

    public BattleRecordedParser(Catalog catalog) {
        this.validClasses = catalog.classes().stream()
                .map(HeroClass::code)
                .collect(Collectors.toUnmodifiableSet());

        Map<ClassCode, Map<String, SubclassCode>> byClass = new EnumMap<>(ClassCode.class);
        for (ClassCode classCode : validClasses) {
            byClass.put(classCode, new java.util.HashMap<>());
        }
        for (Subclass subclass : catalog.subclasses()) {
            byClass.computeIfAbsent(subclass.classCode(), ignored -> new java.util.HashMap<>())
                    .put(subclass.code().value(), subclass.code());
        }
        Map<ClassCode, Map<String, SubclassCode>> frozenByClass = new EnumMap<>(ClassCode.class);
        for (Map.Entry<ClassCode, Map<String, SubclassCode>> entry : byClass.entrySet()) {
            frozenByClass.put(entry.getKey(), Map.copyOf(entry.getValue()));
        }
        this.subclassesByClass = Map.copyOf(frozenByClass);

        this.craftedItemsByCode = catalog.recipes().stream()
                .map(Recipe::result)
                .distinct()
                .collect(Collectors.toUnmodifiableMap(ItemCode::value, code -> code));
    }

    public sealed interface ParseResult {
        record Valid(BattleRecordedEvent event) implements ParseResult {
        }

        record Invalid(String reason) implements ParseResult {
        }
    }

    public ParseResult parse(String rawPayload) {
        if (rawPayload == null || rawPayload.isBlank()) {
            return new ParseResult.Invalid("payload is null or blank");
        }
        JsonNode root;
        try {
            root = MAPPER.readTree(rawPayload);
        } catch (JacksonException e) {
            return new ParseResult.Invalid("malformed JSON: " + e.getOriginalMessage());
        }
        if (root == null || !root.isObject()) {
            return new ParseResult.Invalid("payload must be a JSON object");
        }
        try {
            return new ParseResult.Valid(parseObject(root));
        } catch (IllegalArgumentException e) {
            return new ParseResult.Invalid(e.getMessage());
        }
    }

    private BattleRecordedEvent parseObject(JsonNode root) {
        Set<String> propertyNames = Set.copyOf(root.propertyNames());
        for (String field : propertyNames) {
            if (!REQUIRED_FIELDS.contains(field)) {
                throw new IllegalArgumentException("unknown property: " + field);
            }
        }
        for (String required : REQUIRED_FIELDS) {
            if (!propertyNames.contains(required)) {
                throw new IllegalArgumentException("missing required property: " + required);
            }
        }

        int schemaVersion = requireInt(root.get("schemaVersion"), "schemaVersion");
        if (schemaVersion != BattleRecordedEvent.SCHEMA_VERSION) {
            throw new IllegalArgumentException("unsupported schemaVersion: " + schemaVersion);
        }

        BattleRecordedEvent.BattleId battleId = new BattleRecordedEvent.BattleId(requireString(root.get("battleId"), "battleId"));
        BattleRecordedEvent.RunId runId = new BattleRecordedEvent.RunId(requireString(root.get("runId"), "runId"));
        int round = requireInt(root.get("round"), "round");
        ClassCode classCode = parseClassCode(requireString(root.get("classCode"), "classCode"));
        BattleRecordedEvent.SubclassLabel subclassLabel = parseSubclass(classCode, requireString(root.get("subclassCode"), "subclassCode"));
        List<ItemCode> craftedItems = parseCraftedItemCodes(root.get("craftedItemCodes"));
        BattleRecordedEvent.Outcome outcome = parseEnum(requireString(root.get("outcome"), "outcome"), BattleRecordedEvent.Outcome.class, "outcome");
        BattleRecordedEvent.OpponentKind opponentKind = parseEnum(
                requireString(root.get("opponentKind"), "opponentKind"),
                BattleRecordedEvent.OpponentKind.class,
                "opponentKind");
        Instant recordedAt = parseRecordedAt(requireString(root.get("recordedAt"), "recordedAt"));

        return new BattleRecordedEvent(
                battleId,
                runId,
                round,
                classCode,
                subclassLabel,
                craftedItems,
                outcome,
                opponentKind,
                recordedAt);
    }

    private ClassCode parseClassCode(String raw) {
        ClassCode parsed = parseEnum(raw, ClassCode.class, "classCode");
        if (!validClasses.contains(parsed)) {
            throw new IllegalArgumentException("classCode not in catalog: " + raw);
        }
        return parsed;
    }

    private BattleRecordedEvent.SubclassLabel parseSubclass(ClassCode classCode, String raw) {
        if ("NONE".equals(raw)) {
            return BattleRecordedEvent.SubclassLabel.None.INSTANCE;
        }
        Map<String, SubclassCode> allowed = subclassesByClass.getOrDefault(classCode, Map.of());
        SubclassCode matched = allowed.get(raw);
        if (matched == null) {
            throw new IllegalArgumentException("subclassCode " + raw + " is invalid for classCode " + classCode);
        }
        return new BattleRecordedEvent.SubclassLabel.Selected(matched);
    }

    private List<ItemCode> parseCraftedItemCodes(JsonNode node) {
        if (node == null || !node.isArray()) {
            throw new IllegalArgumentException("craftedItemCodes must be an array");
        }
        if (node.size() > craftedItemsByCode.size()) {
            throw new IllegalArgumentException("craftedItemCodes exceeds maximum of " + craftedItemsByCode.size());
        }
        List<ItemCode> items = new ArrayList<>(node.size());
        Set<ItemCode> seen = new HashSet<>(node.size());
        for (int index = 0; index < node.size(); index++) {
            String raw = requireString(node.get(index), "craftedItemCodes[" + index + "]");
            ItemCode code = craftedItemsByCode.get(raw);
            if (code == null) {
                throw new IllegalArgumentException("unknown or non-crafted item code: " + raw);
            }
            if (!seen.add(code)) {
                throw new IllegalArgumentException("duplicate crafted item code: " + raw);
            }
            items.add(code);
        }
        return List.copyOf(items);
    }

    private static Instant parseRecordedAt(String raw) {
        if (!UTC_RFC_3339.matcher(raw).matches()) {
            throw new IllegalArgumentException("recordedAt must be UTC RFC 3339 ending in Z: " + raw);
        }
        try {
            return Instant.parse(raw);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("invalid recordedAt timestamp: " + raw, e);
        }
    }

    private static int requireInt(JsonNode node, String field) {
        if (node == null || !node.isInt()) {
            throw new IllegalArgumentException(field + " must be an integer");
        }
        return node.intValue();
    }

    private static String requireString(JsonNode node, String field) {
        if (node == null || !node.isString()) {
            throw new IllegalArgumentException(field + " must be a string");
        }
        return node.stringValue();
    }

    private static <E extends Enum<E>> E parseEnum(String raw, Class<E> type, String field) {
        for (E constant : type.getEnumConstants()) {
            if (constant.name().equals(raw)) {
                return constant;
            }
        }
        throw new IllegalArgumentException("invalid " + field + ": " + raw);
    }
}
