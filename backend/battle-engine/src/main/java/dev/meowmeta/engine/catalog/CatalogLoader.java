package dev.meowmeta.engine.catalog;

import static dev.meowmeta.engine.catalog.JsonObject.UNBOUNDED;

import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Polyomino;
import java.nio.file.Path;
import java.util.List;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Parses {@code catalog/*.json} into typed models, rejecting anything {@code catalog/schema/} or its parser invariants forbid. */
public final class CatalogLoader {
    private static final String ROOT = "$";
    private static final JsonMapper MAPPER = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .build();

    private CatalogLoader() {
    }

    public static Catalog load(Path catalogDir) {
        return new Catalog(
                parseItems(read(catalogDir.resolve("items.json"))),
                parseBags(read(catalogDir.resolve("bags.json"))),
                parseRecipes(read(catalogDir.resolve("recipes.json"))),
                parseClasses(read(catalogDir.resolve("classes.json"))),
                parseRules(read(catalogDir.resolve("rules.json"))));
    }

    static List<?> parseFile(Path file) {
        JsonNode root = read(file);
        try {
            return switch (file.getFileName().toString()) {
                case "items.json" -> parseItems(root);
                case "bags.json" -> parseBags(root);
                case "recipes.json" -> parseRecipes(root);
                case "classes.json" -> parseClasses(root);
                case "rules.json" -> List.of(parseRules(root));
                default -> throw new CatalogException(file.toString(), "not a catalog file");
            };
        } catch (CatalogException e) {
            throw new CatalogException(file.toString(), e.getMessage(), e);
        }
    }

    static List<Item> parseItems(JsonNode root) {
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, CatalogLoader::item);
    }

    static List<Bag> parseBags(JsonNode root) {
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, CatalogLoader::bag);
    }

    static List<Recipe> parseRecipes(JsonNode root) {
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, CatalogLoader::recipe);
    }

    static List<HeroClass> parseClasses(JsonNode root) {
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, CatalogLoader::heroClass);
    }

    static Rules parseRules(JsonNode root) {
        JsonObject json = JsonObject.of(root, ROOT);
        return json.with(() -> new Rules(foodCombo(JsonObject.of(json.required("foodCombo"), json.at("foodCombo")))), "foodCombo");
    }

    private static JsonNode read(Path file) {
        try {
            return MAPPER.readTree(file);
        } catch (JacksonException e) {
            throw new CatalogException(file.toString(), e.getOriginalMessage(), e);
        }
    }

    private static Item item(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Item(
                json.itemCode("code"),
                name(json),
                json.distinctList("tags", 1, UNBOUNDED, (tag, at) -> JsonObject.enumOf(tag, at, Tag.class)),
                json.enumValue("rarity", Rarity.class),
                json.enumValue("classPool", ClassPool.class),
                json.gold("price"),
                json.bool("shopEligible"),
                new Permille(json.optionalInteger("sellRefundPermille", 0, 1_000).orElse(500)),
                cells(json),
                json.optional("starSlots")
                        .map(stars -> JsonObject.distinct(
                                JsonObject.listOf(stars, json.at("starSlots"), 0, 8, CatalogLoader::starSlot), json.at("starSlots")))
                        .orElse(List.of()),
                json.optionalMillis("cooldownMs"),
                new MilliStamina(json.optionalInteger("staminaCostMilli", 0, 5_000).orElse(0)),
                json.optionalChance("critBonusPermille"),
                EffectParser.effects(json.required("effects"), json.at("effects"))),
                "code", "name", "tags", "rarity", "classPool", "price", "shopEligible", "sellRefundPermille",
                "cells", "starSlots", "cooldownMs", "staminaCostMilli", "critBonusPermille", "effects");
    }

    private static Bag bag(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Bag(
                json.itemCode("code"),
                name(json),
                json.enumValue("rarity", Rarity.class),
                json.enumValue("classPool", ClassPool.class),
                json.gold("price"),
                json.bool("shopEligible"),
                json.bool("sellable"),
                json.bool("movable"),
                cells(json),
                EffectParser.effects(json.required("effects"), json.at("effects"))),
                "code", "name", "rarity", "classPool", "price", "shopEligible", "sellable", "movable", "cells", "effects");
    }

    private static Recipe recipe(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Recipe(
                JsonObject.construct(json.at("code"), () -> new RecipeCode(json.text("code"))),
                json.itemCode("primary"),
                json.itemCode("secondary"),
                json.itemCode("result")),
                "code", "primary", "secondary", "result");
    }

    private static HeroClass heroClass(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new HeroClass(
                json.enumValue("code", ClassCode.class),
                name(json),
                json.itemCode("starterBag"),
                json.list("starterItems", 2, 3, (code, at) -> JsonObject.construct(at, () -> new ItemCode(JsonObject.textOf(code, at))))),
                "code", "name", "starterBag", "starterItems");
    }

    private static FoodComboRule foodCombo(JsonObject json) {
        return json.with(() -> new FoodComboRule(json.permille("speedBonusPermille")), "speedBonusPermille");
    }

    private static LocalizedName name(JsonObject owner) {
        JsonObject json = JsonObject.of(owner.required("name"), owner.at("name"));
        return json.with(() -> new LocalizedName(
                json.text("vi"),
                json.optional("en").map(en -> JsonObject.textOf(en, json.at("en")))),
                "vi", "en");
    }

    private static Polyomino cells(JsonObject owner) {
        String path = owner.at("cells");
        List<Cell> cells = owner.list("cells", 1, 63, (cell, at) -> {
            JsonObject json = JsonObject.of(cell, at);
            return json.with(() -> new Cell(json.integer("dx", 0, 8), json.integer("dy", 0, 6)), "dx", "dy");
        });
        return JsonObject.construct(path, () -> new Polyomino(cells));
    }

    private static StarSlot starSlot(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new StarSlot(
                new Cell(json.integer("dx", -9, 9), json.integer("dy", -7, 7)),
                json.distinctList("accepts", 1, UNBOUNDED, (tag, at) -> JsonObject.enumOf(tag, at, Tag.class))),
                "dx", "dy", "accepts");
    }
}
