package dev.meowmeta.server.run;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.server.GameServerIntegrationTest;
import dev.meowmeta.server.web.GuestId;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class GuestOwnershipIntegrationTest extends GameServerIntegrationTest {
    private static final String RESERVE_SLOT_0 = "{\"slotIndex\":0,\"reserved\":true}";

    @Test
    void ownedRunAllowsOwnerMutationsAndRejectsMissingOrDifferentGuestId() {
        String guestA = UUID.randomUUID().toString();
        String guestB = UUID.randomUUID().toString();

        HttpResponse<String> created = post("/api/runs", newKey(), createRunBody("CHAOS"), Map.of(GuestId.HEADER, guestA));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        String runId = json(created).get("runId").asString();

        UUID storedGuest = jdbc.sql("SELECT guest_id FROM runs WHERE run_id = ?::uuid")
                .param(runId)
                .query(UUID.class)
                .single();
        assertThat(storedGuest).isEqualTo(UUID.fromString(guestA));

        String beforeForbidden = get("/api/runs/" + runId).body();

        String rejectedKey = newKey();
        HttpResponse<String> wrongGuest = post("/api/runs/" + runId + "/shop/reserve", rejectedKey, RESERVE_SLOT_0,
                Map.of(GuestId.HEADER, guestB));
        assertProblem(wrongGuest, 403, "FORBIDDEN");
        assertThat(get("/api/runs/" + runId).body()).isEqualTo(beforeForbidden);

        HttpResponse<String> missingGuest = post("/api/runs/" + runId + "/shop/reserve", newKey(), RESERVE_SLOT_0);
        assertProblem(missingGuest, 403, "FORBIDDEN");
        assertThat(get("/api/runs/" + runId).body()).isEqualTo(beforeForbidden);

        HttpResponse<String> battleForbidden = post("/api/runs/" + runId + "/battles", newKey(), "", Map.of(GuestId.HEADER, guestB));
        assertProblem(battleForbidden, 403, "FORBIDDEN");
        assertThat(get("/api/runs/" + runId).body()).isEqualTo(beforeForbidden);

        HttpResponse<String> ownerMutation = post("/api/runs/" + runId + "/shop/reserve", rejectedKey, RESERVE_SLOT_0,
                Map.of(GuestId.HEADER, guestA));
        assertThat(ownerMutation.statusCode()).as(ownerMutation.body()).isEqualTo(200);
        JsonNode updated = json(ownerMutation);
        assertThat(updated.get("shop").get("slots").get(0).get("reserved").asBoolean()).isTrue();

        HttpResponse<String> ownerBattle = post("/api/runs/" + runId + "/battles", newKey(), "", Map.of(GuestId.HEADER, guestA));
        assertThat(ownerBattle.statusCode()).as(ownerBattle.body()).isEqualTo(201);
    }

    @Test
    void runCreatedWithoutGuestHeaderRemainsBackwardCompatible() {
        String runId = createRun("RICH");

        UUID storedGuest = jdbc.sql("SELECT guest_id FROM runs WHERE run_id = ?::uuid")
                .param(runId)
                .query(UUID.class)
                .optional()
                .orElse(null);
        assertThat(storedGuest).isNull();

        HttpResponse<String> withoutHeader = post("/api/runs/" + runId + "/shop/reserve", newKey(), RESERVE_SLOT_0);
        assertThat(withoutHeader.statusCode()).as(withoutHeader.body()).isEqualTo(200);

        HttpResponse<String> withHeader = post("/api/runs/" + runId + "/shop/reserve", newKey(),
                "{\"slotIndex\":0,\"reserved\":false}", Map.of(GuestId.HEADER, UUID.randomUUID().toString()));
        assertThat(withHeader.statusCode()).as(withHeader.body()).isEqualTo(200);
    }

    @Test
    void malformedGuestIdHeaderReturns400ValidationFailed() {
        HttpResponse<String> createResponse = post("/api/runs", newKey(), createRunBody("EMO"),
                Map.of(GuestId.HEADER, "not-a-uuid"));
        assertProblem(createResponse, 400, "VALIDATION_FAILED");

        String runId = createRun("EMO");
        HttpResponse<String> mutateResponse = post("/api/runs/" + runId + "/shop/reserve", newKey(), RESERVE_SLOT_0,
                Map.of(GuestId.HEADER, "not-a-uuid"));
        assertProblem(mutateResponse, 400, "VALIDATION_FAILED");
    }

    @Test
    void nonexistentRunWithGuestHeaderStillReturns404NotFound() {
        HttpResponse<String> response = post(
                "/api/runs/00000000-0000-4000-8000-000000000000/shop/reserve",
                newKey(),
                RESERVE_SLOT_0,
                Map.of(GuestId.HEADER, UUID.randomUUID().toString()));
        assertProblem(response, 404, "NOT_FOUND");
    }
}
