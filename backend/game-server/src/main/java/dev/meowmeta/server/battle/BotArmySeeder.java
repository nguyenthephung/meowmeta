package dev.meowmeta.server.battle;

import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

/** Seeds deterministic Phase 6.5 bot ghosts idempotently when {@code meowmeta.seed-bots.enabled=true}. */
@Component
class BotArmySeeder implements ApplicationRunner {
    private static final Logger LOG = LoggerFactory.getLogger(BotArmySeeder.class);

    record SeedResult(int generated, int inserted, int skipped) {
    }

    private final BotArmyGenerator generator;
    private final GhostRepository ghosts;
    private final ConfigurableApplicationContext context;
    private final String balanceVersion;
    private final boolean enabled;
    private final boolean exitAfter;

    BotArmySeeder(
            BotArmyGenerator generator,
            GhostRepository ghosts,
            ConfigurableApplicationContext context,
            @Value("${meowmeta.balance-version:6.5}") String balanceVersion,
            @Value("${meowmeta.seed-bots.enabled:false}") boolean enabled,
            @Value("${meowmeta.seed-bots.exit-after:false}") boolean exitAfter) {
        this.generator = Objects.requireNonNull(generator, "generator");
        this.ghosts = Objects.requireNonNull(ghosts, "ghosts");
        this.context = Objects.requireNonNull(context, "context");
        this.balanceVersion = Objects.requireNonNull(balanceVersion, "balanceVersion");
        this.enabled = enabled;
        this.exitAfter = exitAfter;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        SeedResult result = seed();
        LOG.info("BotArmySeeder finished for balanceVersion={}: generated={}, inserted={}, skipped={}",
                balanceVersion, result.generated(), result.inserted(), result.skipped());
        if (exitAfter) {
            SpringApplication.exit(context, () -> 0);
        }
    }

    SeedResult seed() {
        List<GhostSnapshot> generated = generator.generate(balanceVersion);
        int inserted = 0;
        int skipped = 0;
        for (GhostSnapshot ghost : generated) {
            if (ghosts.insertSeedIfAbsent(ghost)) {
                inserted++;
            } else {
                skipped++;
            }
        }
        return new SeedResult(generated.size(), inserted, skipped);
    }
}
