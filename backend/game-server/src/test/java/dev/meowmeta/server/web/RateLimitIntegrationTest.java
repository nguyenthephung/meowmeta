package dev.meowmeta.server.web;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = {
        "meowmeta.rate-limit.enabled=true",
        "meowmeta.rate-limit.mutations-per-minute=12"
})
class RateLimitIntegrationTest extends GameServerIntegrationTest {
    @Autowired
    private RateLimitProperties properties;

    @Test
    void defaultCreateAndPublicLimitsBindFromApplicationConfig() {
        assertThat(properties.enabled()).isTrue();
        assertThat(properties.createRunPerMinute()).isEqualTo(10);
        assertThat(properties.publicReadPerMinute()).isEqualTo(60);
    }

    @Test
    void createRunRateLimitReturns429ProblemWithRetryAfterAndIsolatesGuests() {
        String guestA = UUID.randomUUID().toString();
        String guestB = UUID.randomUUID().toString();

        for (int i = 0; i < 10; i++) {
            HttpResponse<String> ok = post("/api/runs", newKey(), createRunBody("CHAOS"), Map.of(GuestId.HEADER, guestA));
            assertThat(ok.statusCode()).as("attempt %d: %s", i + 1, ok.body()).isEqualTo(201);
        }

        HttpResponse<String> limited = post("/api/runs", newKey(), createRunBody("CHAOS"), Map.of(GuestId.HEADER, guestA));
        assertRateLimited(limited);

        HttpResponse<String> otherGuest = post("/api/runs", newKey(), createRunBody("CHAOS"), Map.of(GuestId.HEADER, guestB));
        assertThat(otherGuest.statusCode()).as(otherGuest.body()).isEqualTo(201);
    }

    @Test
    void createRunFallsBackToForwardedIpWhenGuestHeaderAbsent() {
        String ipA = "198.51.100." + (10 + (int) (Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 200));
        String ipB = "203.0.113." + (10 + (int) (Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 200));

        for (int i = 0; i < 10; i++) {
            HttpResponse<String> ok = post("/api/runs", newKey(), createRunBody("TECH"),
                    Map.of("X-Forwarded-For", ipA + ", 10.0.0.1"));
            assertThat(ok.statusCode()).as("attempt %d: %s", i + 1, ok.body()).isEqualTo(201);
        }

        HttpResponse<String> limited = post("/api/runs", newKey(), createRunBody("TECH"),
                Map.of("X-Forwarded-For", ipA));
        assertRateLimited(limited);

        HttpResponse<String> otherIp = post("/api/runs", newKey(), createRunBody("TECH"),
                Map.of("X-Forwarded-For", ipB));
        assertThat(otherIp.statusCode()).as(otherIp.body()).isEqualTo(201);
    }

    @Test
    void runMutationsRateLimitReturns429ProblemWithRetryAfter() {
        String guest = UUID.randomUUID().toString();
        HttpResponse<String> created = post("/api/runs", newKey(), createRunBody("RICH"), Map.of(GuestId.HEADER, guest));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        String runId = json(created).get("runId").asString();

        for (int i = 0; i < 12; i++) {
            String body = "{\"slotIndex\":0,\"reserved\":" + (i % 2 == 0) + "}";
            HttpResponse<String> ok = post("/api/runs/" + runId + "/shop/reserve", newKey(), body,
                    Map.of(GuestId.HEADER, guest));
            assertThat(ok.statusCode()).as("mutation %d: %s", i + 1, ok.body()).isEqualTo(200);
        }

        HttpResponse<String> limited = post("/api/runs/" + runId + "/shop/reserve", newKey(),
                "{\"slotIndex\":0,\"reserved\":true}", Map.of(GuestId.HEADER, guest));
        assertRateLimited(limited);
    }

    @Test
    void publicReadMetaStatsRateLimitReturns429ProblemWithRetryAfter() {
        String guest = UUID.randomUUID().toString();

        for (int i = 0; i < 60; i++) {
            HttpResponse<String> ok = get("/api/meta/stats", Map.of(GuestId.HEADER, guest));
            assertThat(ok.statusCode()).as("read %d: %s", i + 1, ok.body()).isEqualTo(200);
        }

        HttpResponse<String> limited = get("/api/meta/stats", Map.of(GuestId.HEADER, guest));
        assertRateLimited(limited);
    }

    private static void assertRateLimited(HttpResponse<String> response) {
        assertProblem(response, 429, "RATE_LIMITED");
        assertThat(json(response).get("type").asString()).isEqualTo("about:blank");
        assertThat(response.headers().firstValue("Retry-After"))
                .isPresent()
                .get()
                .satisfies(value -> assertThat(Integer.parseInt(value)).isGreaterThanOrEqualTo(1));
    }
}
