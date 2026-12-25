package dev.meowmeta.server.battle;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.RunMutations;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
@RestController
class BattleController {
    private final BattleService battles;
    private final ReplayRepository replays;
    private final RunMutations mutations;
    BattleController(BattleService battles, ReplayRepository replays, RunMutations mutations) {
        this.battles = battles;
        this.replays = replays;
        this.mutations = mutations;
    }
    @PostMapping("/api/runs/{runId}/battles")
    ResponseEntity<String> fight(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            HttpServletRequest request) {
        return mutations.create(runId, key, request, Map.of(), () -> battles.fight(runId));
    }
    @GetMapping("/api/battles/{battleId}/replay")
    ResponseEntity<String> replay(@PathVariable BattleId battleId) {
        String replay = replays.find(battleId)
                .orElseThrow(() -> new ApiProblem(ErrorCode.NOT_FOUND, "battle " + battleId + " does not exist"));
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(replay);
    }
}
