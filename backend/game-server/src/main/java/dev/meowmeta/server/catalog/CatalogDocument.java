package dev.meowmeta.server.catalog;
import tools.jackson.databind.JsonNode;
/** {@code Catalog} in {@code docs/API_CONTRACT.yaml}; each property is the loaded file, whose shape catalog/schema owns. */
public record CatalogDocument(JsonNode items, JsonNode bags, JsonNode recipes, JsonNode classes, JsonNode rules) {
}
