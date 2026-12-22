package dev.meowmeta.engine.catalog;

import java.nio.file.Path;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

final class CatalogFiles {
    static final Path CATALOG_DIR = Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("catalog");
    static final Path INVALID_FIXTURES = CATALOG_DIR.resolve("schema/fixtures/invalid");
    static final Path VALID_FIXTURES = CATALOG_DIR.resolve("schema/fixtures/valid");

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private CatalogFiles() {
    }

    static JsonNode json(String text) {
        return MAPPER.readTree(text.replace('\'', '"'));
    }
}
