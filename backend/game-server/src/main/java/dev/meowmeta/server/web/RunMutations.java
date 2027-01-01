package dev.meowmeta.server.web;

import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/** Every run mutation: the per-run lock, soft guest ownership check, and Idempotency-Key record in the same transaction (GDD 7.3). */
@Component
public class RunMutations {
    private final RunLock runLock;
    private final IdempotencyStore idempotency;
    private final RunService runs;

    RunMutations(RunLock runLock, IdempotencyStore idempotency, RunService runs) {
        this.runLock = runLock;
        this.idempotency = idempotency;
        this.runs = runs;
    }

    public ResponseEntity<String> apply(
            RunId runId, IdempotencyKey key, HttpServletRequest request, Object body, Supplier<RunState> mutation) {
        Optional<GuestId> caller = guestHeader(request);
        return runLock.hold(runId, () -> {
            runs.requireOwner(runId, caller);
            return idempotency.execute(key, request, body, HttpStatus.OK, mutation);
        });
    }

    public ResponseEntity<String> create(
            RunId runId, IdempotencyKey key, HttpServletRequest request, Object body, Supplier<String> serializedMutation) {
        Optional<GuestId> caller = guestHeader(request);
        return runLock.hold(runId, () -> {
            runs.requireOwner(runId, caller);
            return idempotency.executeSerialized(key, request, body, HttpStatus.CREATED, serializedMutation);
        });
    }

    private static Optional<GuestId> guestHeader(HttpServletRequest request) {
        String raw = request.getHeader(GuestId.HEADER);
        if (raw == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(GuestId.of(raw));
        } catch (IllegalArgumentException e) {
            throw new ApiProblem(ErrorCode.VALIDATION_FAILED, e.getMessage());
        }
    }
}
