package dev.meowmeta.analytics;

import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.CatalogLoader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.config.TopicBuilder;

@SpringBootApplication
public class MetaAnalyticsApplication {
    private static final String DEFAULT_CATALOG_DIR = "../../catalog";

    public static void main(String[] args) {
        SpringApplication.run(MetaAnalyticsApplication.class, args);
    }

    @Bean
    Catalog catalog(@Value("${meowmeta.catalog-dir:" + DEFAULT_CATALOG_DIR + "}") String configuredDir) {
        return CatalogLoader.load(resolveCatalogDir(configuredDir));
    }

    @Bean
    NewTopic battleRecordedTopic(@Value("${meowmeta.analytics.topic:meowmeta.battle-recorded.v1}") String topic) {
        return TopicBuilder.name(topic).partitions(1).replicas(1).build();
    }

    @Bean
    NewTopic battleRecordedDltTopic(
            @Value("${meowmeta.analytics.dlt-topic:meowmeta.battle-recorded.v1.dlt}") String dltTopic) {
        return TopicBuilder.name(dltTopic).partitions(1).replicas(1).build();
    }

    static Path resolveCatalogDir(String configuredDir) {
        Path primary = Path.of(configuredDir);
        if (Files.isDirectory(primary) || !DEFAULT_CATALOG_DIR.equals(configuredDir)) {
            return primary;
        }
        for (String fallback : List.of("../catalog", "catalog")) {
            Path candidate = Path.of(fallback);
            if (Files.isDirectory(candidate)) {
                return candidate;
            }
        }
        return primary;
    }
}
