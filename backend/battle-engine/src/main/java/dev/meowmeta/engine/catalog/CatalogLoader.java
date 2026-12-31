package dev.meowmeta.engine.catalog;

import static dev.meowmeta.engine.catalog.JsonObject.UNBOUNDED;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Polyomino;
import dev.meowmeta.engine.grid.Rotation;
import java.nio.file.Path;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.StringNode;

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
                parseSubclasses(read(catalogDir.resolve("subclasses.json"))),
                parseRules(read(catalogDir.resolve("rules.json"))));
    }
    /** Parses {@code bots.json} against an already loaded catalog, which owns the bag and item codes it names. */
    public static BotRoster loadBots(Path catalogDir, Catalog catalog) {
        Path file = catalogDir.resolve("bots.json");
        try {
            return new BotRoster(parseBotTemplates(read(file), catalog));
        } catch (CatalogException e) {
            throw new CatalogException(file.toString(), e.getMessage(), e);
        }
    }
    static List<BotTemplate> parseBotTemplates(JsonNode root, Catalog catalog) {
        Map<ItemCode, Item> items = catalog.items().stream().collect(Collectors.toMap(Item::code, Function.identity()));
        Map<ItemCode, Bag> bags = catalog.bags().stream().collect(Collectors.toMap(Bag::code, Function.identity()));
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, (node, path) -> botTemplate(node, path, items, bags));
    }

    static List<?> parseFile(Path file) {
        JsonNode root = read(file);
        try {
            return switch (file.getFileName().toString()) {
                case "items.json" -> parseItems(root);
                case "bags.json" -> parseBags(root);
                case "recipes.json" -> parseRecipes(root);
                case "classes.json" -> parseClasses(root);
                case "subclasses.json" -> parseSubclasses(root);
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

    static List<Subclass> parseSubclasses(JsonNode root) {
        return JsonObject.listOf(root, ROOT, 0, UNBOUNDED, CatalogLoader::subclass);
    }

    static Rules parseRules(JsonNode root) {
        JsonObject json = JsonObject.of(root, ROOT);
        return json.with(() -> new Rules(
                foodCombo(JsonObject.of(json.required("foodCombo"), json.at("foodCombo"))),
                heroHp(JsonObject.of(json.required("heroHp"), json.at("heroHp"))),
                fatigue(JsonObject.of(json.required("fatigue"), json.at("fatigue"))),
                json.integer("subclassPickRound", 2, 10),
                economy(JsonObject.of(json.required("economy"), json.at("economy"))),
                shop(JsonObject.of(json.required("shop"), json.at("shop")))),
                "foodCombo", "heroHp", "fatigue", "subclassPickRound", "economy", "shop");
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
                json.bool("onSaleEligible", true),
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
                "code", "name", "tags", "material", "rarity", "classPool", "price", "shopEligible", "onSaleEligible",
                "sellRefundPermille", "cells", "starSlots", "cooldownMs", "staminaCostMilli", "critBonusPermille", "effects", "fx");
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
                "code", "name", "material", "rarity", "classPool", "price", "shopEligible", "sellable", "movable", "cells", "effects");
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

    private static Subclass subclass(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new Subclass(
                JsonObject.construct(json.at("code"), () -> new SubclassCode(json.text("code"))),
                json.enumValue("classCode", ClassCode.class),
                name(json),
                json.itemCode("relic")),
                "code", "classCode", "name", "relic");
    }

    private static BotTemplate botTemplate(JsonNode node, String path, Map<ItemCode, Item> items, Map<ItemCode, Bag> bags) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new BotTemplate(
                JsonObject.construct(json.at("code"), () -> new BotTemplate.Code(json.text("code"))),
                json.enumValue("classCode", ClassCode.class),
                json.enumValue("tier", BotTier.class),
                json.list("bags", 1, UNBOUNDED, (bag, at) -> botBag(bag, at, bags)),
                json.list("items", 1, UNBOUNDED, (item, at) -> botItem(item, at, items))),
                "code", "classCode", "tier", "bags", "items");
    }
    private static BotTemplate.BotBag botBag(JsonNode node, String path, Map<ItemCode, Bag> bags) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new BotTemplate.BotBag(
                known(bags, json.itemCode("bagCode"), json.at("bagCode"), "bag"), rotation(json), gridPoint(json)),
                "bagCode", "anchor", "rotation");
    }
    private static BotTemplate.BotItem botItem(JsonNode node, String path, Map<ItemCode, Item> items) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new BotTemplate.BotItem(
                known(items, json.itemCode("itemCode"), json.at("itemCode"), "item"), rotation(json), gridPoint(json)),
                "itemCode", "anchor", "rotation");
    }
    private static <T> T known(Map<ItemCode, T> byCode, ItemCode code, String path, String kind) {
        T entry = byCode.get(code);
        if (entry == null) {
            throw new CatalogException(path, code + " is not a " + kind + " in the catalog");
        }
        return entry;
    }
    private static Rotation rotation(JsonObject owner) {
        int degrees = owner.integer("rotation", 0, 270);
        return JsonObject.construct(owner.at("rotation"), () -> Rotation.ofDegrees(degrees));
    }
    private static Cell gridPoint(JsonObject owner) {
        JsonObject json = JsonObject.of(owner.required("anchor"), owner.at("anchor"));
        return json.with(() -> new Cell(
                json.integer("x", 0, EngineLimits.GRID_COLUMNS - 1), json.integer("y", 0, EngineLimits.GRID_ROWS - 1)), "x", "y");
    }
    private static FoodComboRule foodCombo(JsonObject json) {
        return json.with(() -> new FoodComboRule(json.permille("speedBonusPermille")), "speedBonusPermille");
    }
    private static HeroHpCurve heroHp(JsonObject json) {
        return json.with(() -> new HeroHpCurve(
                json.amount("base"),
                json.integer("earlyRounds", 0, 17),
                json.integer("earlyPerRound", 0, 500),
                json.integer("latePerRound", 0, 500)),
                "base", "earlyRounds", "earlyPerRound", "latePerRound");
    }
    private static FatigueRule fatigue(JsonObject json) {
        return json.with(() -> new FatigueRule(new Tick(json.integer("startTick", 1, EngineLimits.MAX_TICKS))), "startTick");
    }

    private static EconomyRule economy(JsonObject json) {
        return json.with(() -> new EconomyRule(
                roundGold(JsonObject.of(json.required("roundGold"), json.at("roundGold"))),
                interest(JsonObject.of(json.required("interest"), json.at("interest"))),
                json.list("streakGold", 1, UNBOUNDED, CatalogLoader::streakTier),
                freeRoll(JsonObject.of(json.required("freeRoll"), json.at("freeRoll"))),
                rollCost(JsonObject.of(json.required("rollCost"), json.at("rollCost")))),
                "roundGold", "interest", "streakGold", "freeRoll", "rollCost");
    }
    private static EconomyRule.RoundGold roundGold(JsonObject json) {
        return json.with(() -> new EconomyRule.RoundGold(json.gold("base"), json.integer("roundCap", 1, 18)), "base", "roundCap");
    }
    private static EconomyRule.Interest interest(JsonObject json) {
        return json.with(() -> new EconomyRule.Interest(
                json.amount("goldPerStep"),
                json.gold("cap"),
                json.optional("classCap").map(caps -> classCaps(JsonObject.of(caps, json.at("classCap")))).orElse(Map.of())),
                "goldPerStep", "cap", "classCap");
    }
    private static Map<ClassCode, Integer> classCaps(JsonObject json) {
        Map<ClassCode, Integer> caps = new EnumMap<>(ClassCode.class);
        for (String field : json.fieldNames()) {
            caps.put(JsonObject.enumOf(StringNode.valueOf(field), json.at(field), ClassCode.class), json.gold(field));
        }
        return caps;
    }
    private static EconomyRule.StreakTier streakTier(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new EconomyRule.StreakTier(json.integer("minStreak", 1, 18), json.gold("gold")), "minStreak", "gold");
    }
    private static EconomyRule.FreeRoll freeRoll(JsonObject json) {
        return json.with(() -> new EconomyRule.FreeRoll(json.integer("minLossStreak", 1, 18)), "minLossStreak");
    }
    private static EconomyRule.RollCost rollCost(JsonObject json) {
        return json.with(() -> new EconomyRule.RollCost(json.gold("base"), json.gold("step"), json.gold("cap")),
                "base", "step", "cap");
    }
    private static ShopRule shop(JsonObject json) {
        return json.with(() -> new ShopRule(
                json.integer("baseOnSalePermille", 0, 1_000),
                json.integer("onSaleCapPermille", 0, 1_000),
                json.list("tiers", 1, 18, CatalogLoader::shopTier)),
                "baseOnSalePermille", "onSaleCapPermille", "tiers");
    }
    private static ShopRule.Tier shopTier(JsonNode node, String path) {
        JsonObject json = JsonObject.of(node, path);
        return json.with(() -> new ShopRule.Tier(
                json.integer("maxRound", 1, 18),
                json.integer("bagChancePermille", 0, 1_000),
                rarityWeights(JsonObject.of(json.required("bagRarityWeights"), json.at("bagRarityWeights"))),
                rarityWeights(JsonObject.of(json.required("itemRarityWeights"), json.at("itemRarityWeights")))),
                "maxRound", "bagChancePermille", "bagRarityWeights", "itemRarityWeights");
    }
    private static Map<Rarity, Integer> rarityWeights(JsonObject json) {
        if (json.fieldNames().isEmpty()) {
            throw new CatalogException(json.at("*"), "expected at least one rarity weight");
        }
        Map<Rarity, Integer> weights = new EnumMap<>(Rarity.class);
        for (String field : json.fieldNames()) {
            Rarity rarity = JsonObject.enumOf(StringNode.valueOf(field), json.at(field), Rarity.class);
            if (rarity == Rarity.UNIQUE) {
                throw new CatalogException(json.at(field), "UNIQUE cannot appear in shop rarity weights");
            }
            weights.put(rarity, json.integer(field, 0, 1_000));
        }
        return weights;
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
