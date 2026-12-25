package dev.meowmeta.server.web;

import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.run.RunId;
import jakarta.servlet.http.HttpServletRequest;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/** Every run mutation: the per-run lock, then the Idempotency-Key record in the same transaction as the change (GDD 7.3). */
@Component
public class RunMutations {
    private final RunLock runLock;
    private final IdempotencyStore idempotency;

    RunMutations(RunLock runLock, IdempotencyStore idempotency) {
        this.runLock = runLock;
        this.idempotency = idempotency;
    }

    public ResponseEntity<String> apply(
            RunId runId, IdempotencyKey key, HttpServletRequest request, Object body, Supplier<RunState> mutation) {
        return runLock.hold(runId, () -> idempotency.execute(key, request, body, HttpStatus.OK, mutation));
    }
    /** A mutation whose first response is {@code 201 Created} with the resource it made, such as a FIGHT replay. */
    public ResponseEntity<String> create(
            RunId runId, IdempotencyKey key, HttpServletRequest request, Object body, Supplier<?> mutation) {
        return runLock.hold(runId, () -> idempotency.execute(key, request, body, HttpStatus.CREATED, mutation));
    }
}
