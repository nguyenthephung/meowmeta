package dev.meowmeta.server.catalog;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
class CatalogIntegrationTest extends GameServerIntegrationTest {
    private static final Path CATALOG_DIR = Path.of("../../catalog");
    private static final JsonMapper JSON = JsonMapper.builder().build();
    @Test
    void t2_catalogReturnsEveryLoadedCatalogFileUnderItsContractProperty() {
        HttpResponse<String> response = get("/api/catalog");
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode catalog = json(response);
        assertThat(catalog.propertyNames()).containsExactly("items", "bags", "recipes", "classes", "rules");
        for (String property : catalog.propertyNames()) {
            assertThat(catalog.get(property)).as(property).isEqualTo(JSON.readTree(CATALOG_DIR.resolve(property + ".json").toFile()));
        }
    }
}
