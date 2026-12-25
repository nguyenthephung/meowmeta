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
        RunPhase phase,
        int paidRolls) {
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
        if (paidRolls < 0) {
            throw new IllegalArgumentException("paidRolls must be non-negative: " + paidRolls);
        }
    }
    /** GDD 1.1 and 1.2: Round 1 of a fresh run in the Shop Phase. */
    public static Run start(RunId runId, RunSeed seed, ClassCode classCode) {
        return new Run(runId, seed, classCode, Round.FIRST, STARTING_HEARTS, 0, Round.FIRST.roundGold(), RunStatus.IN_PROGRESS, RunPhase.SHOP, 0);
    }
    public Run withGold(int newGold) {
        return new Run(runId, seed, classCode, round, hearts, trophies, newGold, status, phase, paidRolls);
    }

    /** {@code paidRolls} counts this round's paid rolls; GDD 2.5 draws the k-th from {@code subSeed(1, round, k)}. */
    public Run afterPaidRoll(int cost) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold - cost, status, phase, paidRolls + 1);
    }

    private static void requireWithin(String field, int value, int max) {
        if (value < 0 || value > max) {
            throw new IllegalArgumentException(field + " must be 0.." + max + ": " + value);
        }
    }
}
