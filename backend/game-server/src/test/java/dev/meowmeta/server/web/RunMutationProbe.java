package dev.meowmeta.server.web;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
/** Test-only run-scoped mutation that drives {@link RunLock} and {@link IdempotencyStore} over real HTTP. */
@TestComponent
@RestController
public class RunMutationProbe {
    public static final String PATH = "/test/runs/%s/probe";
    private final RunLock runLock;
    private final IdempotencyStore idempotency;
    private final RunService runs;
    RunMutationProbe(RunLock runLock, IdempotencyStore idempotency, RunService runs) {
        this.runLock = runLock;
        this.idempotency = idempotency;
        this.runs = runs;
    }
    @PostMapping("/test/runs/{runId}/probe")
    ResponseEntity<String> probe(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            HttpServletRequest request) {
        return runLock.hold(runId, () -> idempotency.execute(key, request, Map.of(), HttpStatus.OK, () -> runs.get(runId)));
    }
}
