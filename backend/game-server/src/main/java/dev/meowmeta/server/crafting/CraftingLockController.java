package dev.meowmeta.server.crafting;

import dev.meowmeta.server.api.CraftingLockRequest;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.RunMutations;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CraftingLockController {
    private final CraftingLockService locks;
    private final RunMutations mutations;

    CraftingLockController(CraftingLockService locks, RunMutations mutations) {
        this.locks = locks;
        this.mutations = mutations;
    }

    @PostMapping("/api/runs/{runId}/crafting/locks")
    ResponseEntity<String> setLock(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody CraftingLockRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> locks.setLock(runId, body));
    }
}
