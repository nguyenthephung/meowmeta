package dev.meowmeta.server.catalog;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.BotRoster;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.CatalogLoader;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.HeroClass;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import java.nio.file.Path;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
/** The catalog game-server loaded: typed engine models plus the file trees served by {@code GET /api/catalog}. */
public final class GameCatalog {
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final Catalog catalog;
    private final CatalogDocument document;
    private final BotRoster bots;
    private final Map<ItemCode, Item> items;
    private final Map<ItemCode, Bag> bags;
    private GameCatalog(Catalog catalog, CatalogDocument document, BotRoster bots) {
        this.catalog = catalog;
        this.document = document;
        this.bots = bots;
        this.items = catalog.items().stream().collect(Collectors.toMap(Item::code, Function.identity()));
        this.bags = catalog.bags().stream().collect(Collectors.toMap(Bag::code, Function.identity()));
    }
    public static GameCatalog load(Path catalogDir) {
        Catalog catalog = CatalogLoader.load(catalogDir);
        return new GameCatalog(catalog, new CatalogDocument(
                read(catalogDir, "items.json"),
                read(catalogDir, "bags.json"),
                read(catalogDir, "recipes.json"),
                read(catalogDir, "classes.json"),
                read(catalogDir, "rules.json")), CatalogLoader.loadBots(catalogDir, catalog));
    }
    public Catalog catalog() {
        return catalog;
    }
    public BotRoster bots() {
        return bots;
    }
    public CatalogDocument document() {
        return document;
    }
    public Optional<Item> item(ItemCode code) {
        return Optional.ofNullable(items.get(code));
    }
    public Optional<Bag> bag(ItemCode code) {
        return Optional.ofNullable(bags.get(code));
    }
    public HeroClass heroClass(ClassCode code) {
        return catalog.classes().stream().filter(heroClass -> heroClass.code() == code).findFirst().orElseThrow();
    }
    private static JsonNode read(Path catalogDir, String file) {
        return JSON.readTree(catalogDir.resolve(file).toFile());
    }
}
