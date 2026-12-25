package dev.meowmeta.server.catalog;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
@Configuration(proxyBeanMethods = false)
class CatalogConfiguration {
    @Bean
    GameCatalog gameCatalog(@Value("${meowmeta.catalog-dir}") String catalogDir) {
        return GameCatalog.load(Path.of(catalogDir));
    }
}
