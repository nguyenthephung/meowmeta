package dev.meowmeta.server.run;
import dev.meowmeta.server.api.CreateRunRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.IdempotencyStore;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
@RestController
class RunController {
    private final RunService runs;
    private final IdempotencyStore idempotency;
    RunController(RunService runs, IdempotencyStore idempotency) {
        this.runs = runs;
        this.idempotency = idempotency;
    }
    @PostMapping("/api/runs")
    ResponseEntity<String> create(
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody CreateRunRequest body,
            HttpServletRequest request) {
        return idempotency.execute(key, request, body, HttpStatus.CREATED, () -> runs.create(body.classCode()));
    }
    @GetMapping("/api/runs/{runId}")
    RunState get(@PathVariable RunId runId) {
        return runs.get(runId);
    }
}
