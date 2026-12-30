package dev.meowmeta.engine.catalog;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Supplier;
import tools.jackson.databind.JsonNode;

final class JsonObject {
    static final int UNBOUNDED = Integer.MAX_VALUE;

    private static final int TICK_MS = 100;

    private final JsonNode node;
    private final String path;

    private JsonObject(JsonNode node, String path) {
        this.node = node;
        this.path = path;
    }

    static JsonObject of(JsonNode node, String path) {
        if (!node.isObject()) {
            throw new CatalogException(path, "expected an object");
        }
        return new JsonObject(node, path);
    }

    static <T> T construct(String path, Supplier<T> constructor) {
        try {
            return constructor.get();
        } catch (IllegalArgumentException e) {
            throw new CatalogException(path, e.getMessage(), e);
        }
    }

    static String textOf(JsonNode node, String path) {
        if (!node.isString() || node.stringValue().isEmpty()) {
            throw new CatalogException(path, "expected a non-empty string");
        }
        return node.stringValue();
    }

    static int integerOf(JsonNode node, String path, int min, int max) {
        if (!node.isInt()) {
            throw new CatalogException(path, "expected an integer");
        }
        int value = node.intValue();
        if (value < min || value > max) {
            throw new CatalogException(path, value + " is outside " + min + ".." + max);
        }
        return value;
    }

    static <E extends Enum<E>> E enumOf(JsonNode node, String path, Class<E> type) {
        if (!node.isString()) {
            throw new CatalogException(path, "expected a " + type.getSimpleName() + " string");
        }
        String text = node.stringValue();
        for (E constant : type.getEnumConstants()) {
            if (constant.name().equals(text)) {
                return constant;
            }
        }
        throw new CatalogException(path, "unknown " + type.getSimpleName() + " '" + text + "'");
    }

    static <T> List<T> listOf(JsonNode node, String path, int minItems, int maxItems, BiFunction<JsonNode, String, T> element) {
        if (!node.isArray()) {
            throw new CatalogException(path, "expected an array");
        }
        if (node.size() < minItems || node.size() > maxItems) {
            throw new CatalogException(path, node.size() + " entries is outside " + minItems + ".." + maxItems);
        }
        List<T> elements = new ArrayList<>(node.size());
        for (int index = 0; index < node.size(); index++) {
            elements.add(element.apply(node.get(index), path + "[" + index + "]"));
        }
        return List.copyOf(elements);
    }

    static <T> List<T> distinct(List<T> elements, String path) {
        Set<T> seen = new HashSet<>();
        for (T element : elements) {
            if (!seen.add(element)) {
                throw new CatalogException(path, "duplicate entry " + element);
            }
        }
        return elements;
    }

    String at(String field) {
        return path + "." + field;
    }

    <T> T with(Supplier<T> constructor, String... allowedFields) {
        Set<String> allowed = Set.of(allowedFields);
        for (String field : node.propertyNames()) {
            if (!allowed.contains(field)) {
                throw new CatalogException(at(field), "unknown property '" + field + "'");
            }
        }
        return construct(path, constructor);
    }

    Set<String> fieldNames() {
        return Set.copyOf(node.propertyNames());
    }
    JsonNode required(String field) {
        JsonNode value = node.get(field);
        if (value == null) {
            throw new CatalogException(at(field), "missing required property");
        }
        return value;
    }

    Optional<JsonNode> optional(String field) {
        return Optional.ofNullable(node.get(field));
    }

    String text(String field) {
        return textOf(required(field), at(field));
    }

    boolean bool(String field) {
        JsonNode value = required(field);
        if (!value.isBoolean()) {
            throw new CatalogException(at(field), "expected a boolean");
        }
        return value.booleanValue();
    }

    boolean bool(String field, boolean absent) {
        return optional(field).isPresent() ? bool(field) : absent;
    }

    int integer(String field, int min, int max) {
        return integerOf(required(field), at(field), min, max);
    }

    Optional<Integer> optionalInteger(String field, int min, int max) {
        return optional(field).map(value -> integerOf(value, at(field), min, max));
    }

    <E extends Enum<E>> E enumValue(String field, Class<E> type) {
        return enumOf(required(field), at(field), type);
    }

    <E extends Enum<E>> Optional<E> optionalEnum(String field, Class<E> type) {
        return optional(field).map(value -> enumOf(value, at(field), type));
    }

    <T> List<T> list(String field, int minItems, int maxItems, BiFunction<JsonNode, String, T> element) {
        return listOf(required(field), at(field), minItems, maxItems, element);
    }

    <T> List<T> distinctList(String field, int minItems, int maxItems, BiFunction<JsonNode, String, T> element) {
        return distinct(list(field, minItems, maxItems, element), at(field));
    }

    ItemCode itemCode(String field) {
        return construct(at(field), () -> new ItemCode(text(field)));
    }

    int amount(String field) {
        return integer(field, 1, 999);
    }

    int gold(String field) {
        return integer(field, 0, 999);
    }

    Millis millis(String field) {
        return millisOf(required(field), at(field));
    }

    Optional<Millis> optionalMillis(String field) {
        return optional(field).map(value -> millisOf(value, at(field)));
    }

    MilliStamina milliStamina(String field) {
        return new MilliStamina(integer(field, 1, 5_000));
    }

    Permille permille(String field) {
        return new Permille(integer(field, 1, 10_000));
    }

    Permille chance(String field) {
        return new Permille(integer(field, 1, 1_000));
    }

    Optional<Permille> optionalChance(String field) {
        return optionalInteger(field, 1, 1_000).map(Permille::new);
    }

    private static Millis millisOf(JsonNode value, String path) {
        int millis = integerOf(value, path, 100, 60_000);
        if (millis % TICK_MS != 0) {
            throw new CatalogException(path, millis + " ms is not a multiple of the " + TICK_MS + " ms tick");
        }
        return new Millis(millis);
    }
}
