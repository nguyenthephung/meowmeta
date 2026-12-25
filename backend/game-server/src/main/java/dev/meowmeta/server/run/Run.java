package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.ClassCode;
import java.util.Objects;
/** The scalar state of one run; bounds follow {@code RunState} in {@code docs/API_CONTRACT.yaml}. */
public record Run(
        RunId runId,
        RunSeed seed,
        ClassCode classCode,
        Round round,
        int hearts,
        int trophies,
        int gold,
        RunStatus status,
        RunPhase phase) {
    public static final int STARTING_HEARTS = 5;
    private static final int MAX_TROPHIES = 18;
    private static final int MAX_GOLD = 999;
    public Run {
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(seed, "seed");
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(round, "round");
        Objects.requireNonNull(status, "status");
        Objects.requireNonNull(phase, "phase");
        requireWithin("hearts", hearts, STARTING_HEARTS);
        requireWithin("trophies", trophies, MAX_TROPHIES);
        requireWithin("gold", gold, MAX_GOLD);
    }
    /** GDD 1.1 and 1.2: Round 1 of a fresh run in the Shop Phase. */
    public static Run start(RunId runId, RunSeed seed, ClassCode classCode) {
        return new Run(runId, seed, classCode, Round.FIRST, STARTING_HEARTS, 0, Round.FIRST.roundGold(), RunStatus.IN_PROGRESS, RunPhase.SHOP);
    }
    private static void requireWithin(String field, int value, int max) {
        if (value < 0 || value > max) {
            throw new IllegalArgumentException(field + " must be 0.." + max + ": " + value);
        }
    }
}
