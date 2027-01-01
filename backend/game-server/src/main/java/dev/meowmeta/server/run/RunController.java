package dev.meowmeta.server.run;
import dev.meowmeta.server.api.ChooseSubclassRequest;
import dev.meowmeta.server.api.CreateRunRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.api.VictoryChoiceRequest;
import dev.meowmeta.server.web.GuestId;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.IdempotencyStore;
import dev.meowmeta.server.web.RunMutations;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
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
    private final RunChoices choices;
    private final IdempotencyStore idempotency;
    private final RunMutations mutations;
    RunController(RunService runs, RunChoices choices, IdempotencyStore idempotency, RunMutations mutations) {
        this.runs = runs;
        this.choices = choices;
        this.idempotency = idempotency;
        this.mutations = mutations;
    }
    @PostMapping("/api/runs")
    ResponseEntity<String> create(
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestHeader(value = GuestId.HEADER, required = false) GuestId guestId,
            @RequestBody CreateRunRequest body,
            HttpServletRequest request) {
        return idempotency.execute(key, request, body, HttpStatus.CREATED,
                () -> runs.create(body.classCode(), Optional.ofNullable(guestId)));
    }
    @GetMapping("/api/runs/{runId}")
    RunState get(@PathVariable RunId runId) {
        return runs.get(runId);
    }
    @PostMapping("/api/runs/{runId}/subclass")
    ResponseEntity<String> chooseSubclass(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody ChooseSubclassRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> choices.chooseSubclass(runId, body.code()));
    }
    @PostMapping("/api/runs/{runId}/victory-choice")
    ResponseEntity<String> chooseVictoryPath(
            @PathVariable RunId runId,
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody VictoryChoiceRequest body,
            HttpServletRequest request) {
        return mutations.apply(runId, key, request, body, () -> choices.chooseVictoryPath(runId, body.choice()));
    }
}
