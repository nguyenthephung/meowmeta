package dev.meowmeta.server.fixture;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.server.api.CreateFixtureRunRequest;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.RoundIncome;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunEconomy;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunPhase;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.run.RunStatus;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import dev.meowmeta.server.web.IdempotencyKey;
import dev.meowmeta.server.web.IdempotencyStore;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
/** {@code createFixtureRun} in {@code docs/API_CONTRACT.yaml}; registered only under the Spring profile {@code e2e} (Q8). */
@Profile("e2e")
@RestController
class FixtureRunController {
    private final GameCatalog catalog;
    private final RunService runs;
    private final IdempotencyStore idempotency;
    FixtureRunController(GameCatalog catalog, RunService runs, IdempotencyStore idempotency) {
        this.catalog = catalog;
        this.runs = runs;
        this.idempotency = idempotency;
    }
    @PostMapping("/api/test-fixtures/runs")
    ResponseEntity<String> create(
            @RequestHeader("Idempotency-Key") IdempotencyKey key,
            @RequestBody CreateFixtureRunRequest body,
            HttpServletRequest request) {
        return idempotency.execute(key, request, body, HttpStatus.CREATED, () -> create(body));
    }
    private RunState create(CreateFixtureRunRequest body) {
        Round round = new Round(body.round());
        boolean victoryChoice = body.trophies() == Run.VICTORY_TROPHIES;
        requireReachable(body, round, victoryChoice);
        EconomyRule economy = catalog.catalog().rules().economy();
        RoundIncome income = new RoundIncome(economy.baseGold(round.value()), 0, 0);
        return runs.begin(new Run(RunId.random(), runs.newSeed(), body.classCode(), round, body.hearts(), body.trophies(), income.total(),
                RunStatus.IN_PROGRESS, victoryChoice ? RunPhase.VICTORY_CHOICE : RunPhase.SHOP, RunEconomy.START.credited(income), 0, 0,
                Optional.empty(), body.subclass()));
    }
    /**
     * A Shop fixture has fought {@code round - 1} battles; a Victory choice fixture has also fought the battle of {@code round},
     * which must come before Round 18 (GDD 1.1). The subclass is picked exactly from {@code subclassPickRound} on (GDD 1.2).
     */
    private void requireReachable(CreateFixtureRunRequest body, Round round, boolean victoryChoice) {
        int battlesFought = victoryChoice ? round.value() : round.value() - 1;
        int results = body.trophies() + (Run.STARTING_HEARTS - body.hearts());
        if (results > battlesFought) {
            throw invalid(results + " battle results in " + battlesFought + " battles");
        }
        if (victoryChoice && round.isLast()) {
            throw invalid("10 trophies in Round 18 end the run in VICTORY, not VICTORY_CHOICE");
        }
        boolean picked = round.value() >= catalog.catalog().rules().subclassPickRound();
        if (picked != body.subclass().isPresent()) {
            throw invalid("subclassCode is required from Round " + catalog.catalog().rules().subclassPickRound() + " on and forbidden before it");
        }
    }
    private static ApiProblem invalid(String detail) {
        return new ApiProblem(ErrorCode.VALIDATION_FAILED, detail);
    }
}
