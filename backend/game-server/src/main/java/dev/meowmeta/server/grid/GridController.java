package dev.meowmeta.server.grid;

import dev.meowmeta.server.api.PlaceBagRequest;
import dev.meowmeta.server.api.PlaceItemRequest;
import dev.meowmeta.server.api.RotateItemRequest;
import dev.meowmeta.server.api.StoreItemRequest;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.RunMutations;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/runs/{runId}/grid")
class GridController {
    private final GridService grid;
    private final RunMutations mutations;

    GridController(GridService grid, RunMutations mutations) {
        this.grid = grid;
        this.mutations = mutations;
    }

    @PostMapping("/place")
    ResponseEntity<String> place(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody PlaceItemRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> grid.place(runId, body));
    }

    @PostMapping("/rotate")
    ResponseEntity<String> rotate(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody RotateItemRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> grid.rotate(runId, body));
    }

    @PostMapping("/storage")
    ResponseEntity<String> store(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody StoreItemRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> grid.store(runId, body));
    }

    @PostMapping("/bags/place")
    ResponseEntity<String> placeBag(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody PlaceBagRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> grid.placeBag(runId, body));
    }
}
