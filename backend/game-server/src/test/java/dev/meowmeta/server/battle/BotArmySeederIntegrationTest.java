package dev.meowmeta.server.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class BotArmySeederIntegrationTest extends GameServerIntegrationTest {
    private static final String BALANCE_VERSION = "6.5";

    @Autowired
    BotArmySeeder seeder;

    @Autowired
    BotArmyGenerator generator;

    @Autowired
    GhostSanityGate sanityGate;

    @Autowired
    GhostRepository ghosts;

    @Autowired
    LoadoutMapper loadouts;

    @Autowired
    GameCatalog catalog;

    @Test
    void seeds72ValidIdempotentBotGhostsAcrossAllClassesAndRoundsWithoutTouchingRunsOrOutbox() {
        jdbc.sql("DELETE FROM ghosts WHERE source = 'SEED_BOT'").update();
        try {
            long runsBefore = count("runs");
            long outboxBefore = count("analytics_outbox");

            BotArmySeeder.SeedResult first = seeder.seed();
            BotArmySeeder.SeedResult second = seeder.seed();

            assertThat(first.generated()).isEqualTo(72);
            assertThat(first.inserted()).isEqualTo(72);
            assertThat(first.skipped()).isEqualTo(0);
            assertThat(second.generated()).isEqualTo(72);
            assertThat(second.inserted()).isEqualTo(0);
            assertThat(second.skipped()).isEqualTo(72);

            assertThat(count("runs")).isEqualTo(runsBefore);
            assertThat(count("analytics_outbox")).isEqualTo(outboxBefore);

            Integer storedSeedCount = jdbc.sql("""
                            SELECT count(*) FROM ghosts
                            WHERE source = 'SEED_BOT' AND balance_version = ? AND run_id IS NULL AND seed_key IS NOT NULL""")
                    .param(BALANCE_VERSION)
                    .query(Integer.class)
                    .single();
            assertThat(storedSeedCount).isEqualTo(72);

            List<String> coverage = jdbc.sql("""
                            SELECT class_code || ':' || round FROM ghosts
                            WHERE source = 'SEED_BOT' AND balance_version = ?""")
                    .param(BALANCE_VERSION)
                    .query(String.class)
                    .list();
            Set<String> expectedCoverage = new HashSet<>();
            for (ClassCode classCode : ClassCode.values()) {
                for (int round = 1; round <= 18; round++) {
                    expectedCoverage.add(classCode.name() + ":" + round);
                }
            }
            assertThat(coverage).containsExactlyInAnyOrderElementsOf(expectedCoverage);

            BattleRules rules = BattleRules.of(catalog.catalog());
            int verifiedCount = 0;
            for (int round = 1; round <= 18; round++) {
                GhostRepository.Candidates pool = GhostRepository.Candidates.sameRound(BALANCE_VERSION, new Round(round), RunId.random());
                int countInRound = ghosts.count(pool);
                for (int index = 0; index < countInRound; index++) {
                    GhostSnapshot snapshot = ghosts.candidate(pool, index);
                    if (snapshot.source() != GhostSnapshot.Source.SEED_BOT) {
                        continue;
                    }
                    verifiedCount++;
                    assertThat(snapshot.runId()).isEmpty();
                    assertThat(snapshot.seedKey()).isPresent();
                    assertThat(snapshot.balanceVersion()).isEqualTo(BALANCE_VERSION);
                    assertThat(sanityGate.accepts(snapshot)).as("sanity gate for %s", snapshot.seedKey()).isTrue();

                    Loadout loadout = loadouts.ghost(snapshot);
                    List<BattleEvent> events = BattleSimulator.simulate(rules, 7000L + round * 31L + index, loadout, loadout);
                    assertThat(events.getLast()).isInstanceOf(BattleEnded.class);
                    BattleEnded ended = (BattleEnded) events.getLast();
                    assertThat(ended.totalTicks().value()).isLessThanOrEqualTo(EngineLimits.MAX_TICKS);
                }
            }
            assertThat(verifiedCount).isEqualTo(72);
            assertThat(generator.generate(BALANCE_VERSION)).isEqualTo(generator.generate(BALANCE_VERSION));
        } finally {
            jdbc.sql("DELETE FROM ghosts WHERE source = 'SEED_BOT'").update();
        }
    }

    private long count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }
}
