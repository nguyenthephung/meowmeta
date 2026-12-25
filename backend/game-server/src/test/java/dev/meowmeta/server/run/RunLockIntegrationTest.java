package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.web.RunLock;
import dev.meowmeta.server.web.RunMutationProbe;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.redisson.api.RLock;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Autowired;
class RunLockIntegrationTest extends GameServerIntegrationTest {
    @Autowired
    private RedissonClient redisson;
    @Test
    void t2_gdd7_3_aMutationOnARunWhoseLockIsHeldReturns409RunLockedWithoutWaiting() {
        String runId = createRun("CHAOS");
        String key = newKey();
        RLock lock = redisson.getLock(RunLock.key(RunId.of(runId)));
        lock.lock();
        try {
            assertProblem(post(probe(runId), key, "{}"), 409, "RUN_LOCKED");
        } finally {
            lock.unlock();
        }
        HttpResponse<String> afterRelease = post(probe(runId), key, "{}");
        assertThat(afterRelease.statusCode()).as(afterRelease.body()).isEqualTo(200);
        assertThat(json(afterRelease).get("runId").asString()).isEqualTo(runId);
    }
    @Test
    void gdd7_3_aMutationReleasesTheRunLockWhenItFinishes() {
        String runId = createRun("EMO");
        assertThat(post(probe(runId), newKey(), "{}").statusCode()).isEqualTo(200);
        assertThat(redisson.getLock(RunLock.key(RunId.of(runId))).isLocked()).isFalse();
        assertThat(post(probe(runId), newKey(), "{}").statusCode()).isEqualTo(200);
    }
    @Test
    void t2_aMutationOnAnUnknownRunReturns404NotFoundAndReleasesTheLock() {
        String runId = "00000000-0000-4000-8000-000000000000";
        assertProblem(post(probe(runId), newKey(), "{}"), 404, "NOT_FOUND");
        assertThat(redisson.getLock(RunLock.key(RunId.of(runId))).isLocked()).isFalse();
    }
    private static String probe(String runId) {
        return RunMutationProbe.PATH.formatted(runId);
    }
}
