package dev.meowmeta.engine.event;

import static dev.meowmeta.engine.layout.LayoutFixtures.CATALOG;
import static dev.meowmeta.engine.layout.LayoutFixtures.placed;
import static dev.meowmeta.engine.layout.LayoutFixtures.withExtraEffects;
import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.FreezeSelector;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedBag;
import dev.meowmeta.engine.layout.PlacedItem;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.dataformat.yaml.YAMLMapper;

class BattleEventContractTest {
    private static final Path CONTRACT = Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("docs/API_CONTRACT.yaml");
    private static final String LOCAL_REF = "#/components/schemas/";
    private static final JsonNode SCHEMAS = YAMLMapper.builder().build().readTree(CONTRACT.toFile()).path("components").path("schemas");

    @Test
    void gdd62_everySerializedEventMatchesItsContractSchemaFieldsAndRequiredFields() {
        JsonNode events = JsonMapper.builder().build().readTree(BattleEventJson.write(battleEmittingEverySealedEvent()));
        List<String> violations = new ArrayList<>();

        for (JsonNode event : events) {
            String type = event.path("type").asString();
            JsonNode schemaRef = SCHEMAS.path("BattleEvent").path("discriminator").path("mapping").path(type);
            if (schemaRef.isMissingNode()) {
                violations.add("unknown event type " + type);
                continue;
            }
            check(resolve(schemaRef.asString()), event, type, violations);
        }

        assertThat(violations).isEmpty();
    }

    @Test
    void gdd62_contractFixtureBattleEmitsEverySealedEventType() {
        JsonNode events = JsonMapper.builder().build().readTree(BattleEventJson.write(battleEmittingEverySealedEvent()));
        Set<String> emitted = new LinkedHashSet<>();
        events.forEach(event -> emitted.add(event.path("type").asString()));

        assertThat(emitted).containsExactlyInAnyOrderElementsOf(
                Arrays.stream(BattleEvent.class.getPermittedSubclasses()).map(Class::getSimpleName).toList());
    }

    private static List<BattleEvent> battleEmittingEverySealedEvent() {
        List<PlacedBag> bags = List.of(
                new PlacedBag(new InstanceId("bag00001"), bag("STARTER_BACKPACK"), Rotation.R90, new Cell(0, 0)),
                new PlacedBag(new InstanceId("bag00002"), bag("STARTER_BACKPACK"), Rotation.R0, new Cell(3, 0)));
        Loadout left = Loadout.of(ClassCode.TECH, new Hp(Hp.MAX), bags, List.of(
                placed("spear001", "PIXEL_PIG_SPEAR", 0, 0),
                placed("spear002", "PIXEL_PIG_SPEAR", 1, 0),
                placed("spear003", "PIXEL_PIG_SPEAR", 2, 0),
                placed("spear004", "PIXEL_PIG_SPEAR", Rotation.R90, 0, 3),
                placed("chili001", "BIRD_EYE_CHILI", 3, 0),
                placed("milktea1", "BUBBLE_MILK_TEA", 4, 0)));
        Loadout right = Loadout.of(ClassCode.RICH, new Hp(Hp.MAX), List.of(), List.of());
        List<BattleEvent> events = new ArrayList<>(BattleSimulator.simulate(BattleRules.of(CATALOG), -7_046_029_254_386_353_131L, left, right));
        events.addAll(battleWithDivineShieldFreezesAndRevive());
        return events;
    }

    private static List<BattleEvent> battleWithDivineShieldFreezesAndRevive() {
        List<PlacedBag> bags = List.of(new PlacedBag(new InstanceId("bag00001"), bag("STARTER_BACKPACK"), Rotation.R0, new Cell(0, 0)));
        Effect freezes = new Effect(new Trigger.BattleStart(), List.of(), Optional.empty(), List.of(
                new Action.FreezeItem(FreezeSelector.MOST_EXPENSIVE_ENEMY_ITEM, new Millis(1_000)),
                new Action.FreezeStamina(new Millis(1_000))));
        Loadout left = Loadout.of(ClassCode.TECH, new Hp(50), bags, List.of(
                new PlacedItem(new InstanceId("freezer1"), withExtraEffects("MEDICAL_MASK", freezes), Rotation.R0, new Cell(0, 0)),
                placed("duster01", "FEATHER_DUSTER", 1, 0)));
        Effect revive = new Effect(new Trigger.Passive(), List.of(), Optional.empty(), List.of(new Action.Revive(new Permille(200))));
        Effect shield = new Effect(new Trigger.BattleStart(), List.of(), Optional.empty(), List.of(new Action.DivineShield(1, 1)));
        Loadout right = Loadout.of(ClassCode.EMO, new Hp(1), bags, List.of(
                new PlacedItem(new InstanceId("reviver1"), withExtraEffects("FEATHER_DUSTER", revive, shield), Rotation.R0, new Cell(0, 0))));
        return BattleSimulator.simulate(BattleRules.of(CATALOG), 2L, left, right);
    }

    private static dev.meowmeta.engine.catalog.Bag bag(String code) {
        return CATALOG.bags().stream().filter(bag -> bag.code().value().equals(code)).findFirst().orElseThrow();
    }

    private static JsonNode resolve(String ref) {
        return ref.startsWith(LOCAL_REF) ? SCHEMAS.path(ref.substring(LOCAL_REF.length())) : null;
    }

    private static void check(JsonNode schema, JsonNode value, String path, List<String> violations) {
        if (schema == null) {
            return;
        }
        if (schema.has("$ref")) {
            check(resolve(schema.path("$ref").asString()), value, path, violations);
        }
        if (schema.has("const") && !schema.path("const").equals(value)) {
            violations.add(path + " must be " + schema.path("const") + " but was " + value);
        }
        if (schema.has("enum") && !contains(schema.path("enum"), value)) {
            violations.add(path + " must be one of " + schema.path("enum") + " but was " + value);
        }
        checkType(schema, value, path, violations);
        if (schema.has("properties")) {
            checkObject(schema, value, path, violations);
        }
        if (schema.has("items") && value.isArray()) {
            for (int index = 0; index < value.size(); index++) {
                check(schema.path("items"), value.get(index), path + "[" + index + "]", violations);
            }
        }
    }

    private static void checkObject(JsonNode schema, JsonNode value, String path, List<String> violations) {
        if (!value.isObject()) {
            violations.add(path + " must be an object but was " + value);
            return;
        }
        JsonNode properties = schema.path("properties");
        schema.path("required").forEach(required -> {
            if (!value.has(required.asString())) {
                violations.add(path + " is missing required field " + required.asString());
            }
        });
        for (String field : value.propertyNames()) {
            if (!properties.has(field)) {
                violations.add(path + " has field " + field + " that the contract does not declare");
            } else {
                check(properties.path(field), value.path(field), path + "." + field, violations);
            }
        }
    }

    private static void checkType(JsonNode schema, JsonNode value, String path, List<String> violations) {
        String type = schema.path("type").asString("");
        boolean matches = switch (type) {
            case "integer" -> value.isIntegralNumber()
                    && (!schema.has("minimum") || value.asLong() >= schema.path("minimum").asLong())
                    && (!schema.has("maximum") || value.asLong() <= schema.path("maximum").asLong());
            case "string" -> value.isString()
                    && (!schema.has("pattern") || value.asString().matches(schema.path("pattern").asString()));
            case "boolean" -> value.isBoolean();
            case "array" -> value.isArray();
            case "object" -> value.isObject();
            default -> true;
        };
        if (!matches) {
            violations.add(path + " does not satisfy " + schema + ": " + value);
        }
    }

    private static boolean contains(JsonNode options, JsonNode value) {
        for (JsonNode option : options) {
            if (option.equals(value)) {
                return true;
            }
        }
        return false;
    }
}
