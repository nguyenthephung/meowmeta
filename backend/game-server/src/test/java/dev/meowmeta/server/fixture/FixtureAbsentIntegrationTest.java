package dev.meowmeta.server.fixture;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
class FixtureAbsentIntegrationTest extends GameServerIntegrationTest {
    @Autowired
    private ApplicationContext context;
    @Test
    void t3_q8_withoutTheE2eProfileNoFixtureBeanExistsAndTheFixtureRouteIs404() {
        assertThat(context.getEnvironment().getActiveProfiles()).doesNotContain("e2e");
        assertThat(context.getBeanNamesForType(FixtureRunController.class)).isEmpty();
        long runs = runCount();
        assertProblem(post("/api/test-fixtures/runs", newKey(), "{\"classCode\":\"EMO\",\"round\":4,\"trophies\":0,\"hearts\":5}"),
                404, "NOT_FOUND");
        assertThat(runCount()).isEqualTo(runs);
    }
}
