package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
class IdempotencyIntegrationTest extends GameServerIntegrationTest {
    @Test
    void t2_replayingTheSameKeyAndBodyReturnsTheSameStatusAndBodyAndStoresOneRun() {
        String key = newKey();
        long before = runCount();
        HttpResponse<String> first = post("/api/runs", key, createRunBody("RICH"));
        HttpResponse<String> replay = post("/api/runs", key, " { \"classCode\" : \"RICH\" } ");
        assertThat(first.statusCode()).as(first.body()).isEqualTo(201);
        assertThat(replay.statusCode()).isEqualTo(first.statusCode());
        assertThat(replay.body()).isEqualTo(first.body());
        assertThat(runCount()).isEqualTo(before + 1);
    }
    @Test
    void t2_gdd7_3_theIdempotencyRecordIsStoredInPostgres() {
        String key = newKey();
        HttpResponse<String> created = post("/api/runs", key, createRunBody("EMO"));
        String storedBody = jdbc.sql("SELECT response_body FROM idempotency_records WHERE idempotency_key = ?")
                .param(key).query(String.class).single();
        assertThat(storedBody).isEqualTo(created.body());
    }
    @Test
    void t2_sameKeyWithADifferentBodyReturns409IdempotencyKeyReused() {
        String key = newKey();
        post("/api/runs", key, createRunBody("CHAOS"));
        long before = runCount();
        assertProblem(post("/api/runs", key, createRunBody("TECH")), 409, "IDEMPOTENCY_KEY_REUSED");
        assertThat(runCount()).isEqualTo(before);
    }
    @Test
    void t2_missingIdempotencyKeyReturns400ValidationFailed() {
        long before = runCount();
        assertProblem(post("/api/runs", null, createRunBody("CHAOS")), 400, "VALIDATION_FAILED");
        assertThat(runCount()).isEqualTo(before);
    }
    @Test
    void apiContract_idempotencyKeyOutsideThePatternReturns400ValidationFailed() {
        assertProblem(post("/api/runs", "short", createRunBody("CHAOS")), 400, "VALIDATION_FAILED");
        assertProblem(post("/api/runs", "has spaces in it", createRunBody("CHAOS")), 400, "VALIDATION_FAILED");
        assertProblem(post("/api/runs", "k".repeat(129), createRunBody("CHAOS")), 400, "VALIDATION_FAILED");
    }
    @Test
    void gdd7_3_concurrentRequestsWithTheSameKeyAndBodyStoreOneRunAndReturnTheSameResponse() {
        String key = newKey();
        long before = runCount();
        CountDownLatch start = new CountDownLatch(1);
        List<CompletableFuture<HttpResponse<String>>> requests = IntStream.range(0, 4)
                .mapToObj(ignored -> CompletableFuture.supplyAsync(() -> {
                    awaitQuietly(start);
                    return post("/api/runs", key, createRunBody("CHAOS"));
                }))
                .toList();
        start.countDown();
        List<HttpResponse<String>> responses = requests.stream().map(CompletableFuture::join).toList();
        assertThat(responses).extracting(HttpResponse::statusCode).containsOnly(201);
        assertThat(responses).extracting(HttpResponse::body).containsOnly(responses.getFirst().body());
        assertThat(runCount()).isEqualTo(before + 1);
    }
    private static void awaitQuietly(CountDownLatch latch) {
        try {
            latch.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
