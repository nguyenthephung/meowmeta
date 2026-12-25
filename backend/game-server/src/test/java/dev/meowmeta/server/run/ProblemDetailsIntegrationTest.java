package dev.meowmeta.server.run;
import dev.meowmeta.server.GameServerIntegrationTest;
import org.junit.jupiter.api.Test;
class ProblemDetailsIntegrationTest extends GameServerIntegrationTest {
    @Test
    void t2_unknownRunReturns404NotFoundProblem() {
        assertProblem(get("/api/runs/00000000-0000-4000-8000-000000000000"), 404, "NOT_FOUND");
    }
    @Test
    void apiContract_runIdThatIsNotAUuidReturns400ValidationFailed() {
        assertProblem(get("/api/runs/not-a-uuid"), 400, "VALIDATION_FAILED");
    }
    @Test
    void apiContract_unknownClassCodeReturns400ValidationFailed() {
        assertProblem(post("/api/runs", newKey(), createRunBody("WIZARD")), 400, "VALIDATION_FAILED");
    }
    @Test
    void apiContract_numericClassCodeReturns400ValidationFailed() {
        assertProblem(post("/api/runs", newKey(), "{\"classCode\":0}"), 400, "VALIDATION_FAILED");
    }
    @Test
    void apiContract_missingClassCodeReturns400ValidationFailed() {
        assertProblem(post("/api/runs", newKey(), "{}"), 400, "VALIDATION_FAILED");
    }
    @Test
    void apiContract_createRunRequestRejectsAdditionalProperties() {
        assertProblem(post("/api/runs", newKey(), "{\"classCode\":\"CHAOS\",\"gold\":999}"), 400, "VALIDATION_FAILED");
    }
    @Test
    void apiContract_malformedJsonReturns400ValidationFailed() {
        assertProblem(post("/api/runs", newKey(), "{\"classCode\":"), 400, "VALIDATION_FAILED");
    }
    @Test
    void t2_unknownRouteReturns404NotFoundProblem() {
        assertProblem(get("/api/nothing-here"), 404, "NOT_FOUND");
    }
}
