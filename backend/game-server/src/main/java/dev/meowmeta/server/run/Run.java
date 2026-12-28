package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.engine.catalog.SubclassCode;
import java.util.Objects;
import java.util.Optional;
/**
 * The scalar state of one run; bounds follow {@code RunState} in {@code docs/API_CONTRACT.yaml}. {@code shopRolls} counts this
 * Round's rolls, free and paid together (GDD 2.5 {@code subSeed(1, round, k)}); {@code lastBot} is the template of the previous
 * battle when that battle was a BOT (GDD 1.3); {@code subclass} is the GDD 1.2 pick, kept after its relic is sold.
 */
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
        RunEconomy economy,
        int shopRolls,
        int freeRolls,
        Optional<BotTemplate.Code> lastBot,
        Optional<SubclassCode> subclass) {
    public static final int STARTING_HEARTS = 5;
    public static final int VICTORY_TROPHIES = 10;
    private static final int MAX_TROPHIES = 18;
    private static final int MAX_GOLD = 999;
    private static final int MAX_FREE_ROLLS = 1;
    public Run {
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(seed, "seed");
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(round, "round");
        Objects.requireNonNull(status, "status");
        Objects.requireNonNull(phase, "phase");
        Objects.requireNonNull(economy, "economy");
        Objects.requireNonNull(lastBot, "lastBot");
        Objects.requireNonNull(subclass, "subclass");
        requireWithin("hearts", hearts, STARTING_HEARTS);
        requireWithin("trophies", trophies, MAX_TROPHIES);
        requireWithin("gold", gold, MAX_GOLD);
        requireWithin("freeRolls", freeRolls, MAX_FREE_ROLLS);
        if (shopRolls < 0) {
            throw new IllegalArgumentException("shopRolls must be non-negative: " + shopRolls);
        }
        if (phase == RunPhase.SUBCLASS_SELECT && subclass.isPresent()) {
            throw new IllegalArgumentException("a run with subclass " + subclass.get() + " cannot be in SUBCLASS_SELECT");
        }
        if (phase == RunPhase.VICTORY_CHOICE && (status != RunStatus.IN_PROGRESS || trophies != VICTORY_TROPHIES)) {
            throw new IllegalArgumentException("VICTORY_CHOICE needs status IN_PROGRESS and 10 trophies: " + status + ", " + trophies);
        }
        boolean ended = status == RunStatus.VICTORY || status == RunStatus.GAME_OVER;
        if (ended != (phase == RunPhase.ENDED)) {
            throw new IllegalArgumentException("phase ENDED goes with status VICTORY or GAME_OVER: " + status + ", " + phase);
        }
    }
    /** GDD 1.2 and STATECHART 1: Round 1 of a fresh run in the Shop Phase, credited base income only. */
    public static Run start(RunId runId, RunSeed seed, ClassCode classCode, EconomyRule economy) {
        RoundIncome income = new RoundIncome(economy.baseGold(Round.FIRST.value()), 0, 0);
        return new Run(runId, seed, classCode, Round.FIRST, STARTING_HEARTS, 0, income.total(), RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START.credited(income), 0, 0, Optional.empty(), Optional.empty());
    }
    public Run withGold(int newGold) {
        return new Run(runId, seed, classCode, round, hearts, trophies, newGold, status, phase, economy, shopRolls, freeRolls, lastBot,
                subclass);
    }
    public Run withLastBot(Optional<BotTemplate.Code> bot) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls, freeRolls, bot, subclass);
    }
    public Run withSubclass(SubclassCode picked) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls, freeRolls, lastBot,
                Optional.of(picked));
    }
    /** STATECHART 1 {@code SubclassSelect -> Shop}: the pick and phase SHOP together, before {@code SHOP_START}. */
    public Run afterSubclassPick(SubclassCode picked) {
        if (phase != RunPhase.SUBCLASS_SELECT) {
            throw new IllegalStateException("run " + runId + " picks a subclass only in SUBCLASS_SELECT, not " + phase);
        }
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, RunPhase.SHOP, economy, shopRolls, freeRolls, lastBot,
                Optional.of(picked));
    }
    public Run inPhase(RunPhase changedPhase) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, changedPhase, economy, shopRolls, freeRolls, lastBot,
                subclass);
    }
    /** GDD 2.5: 0 gold while a free roll is left, otherwise {@code rollCost}. */
    public int rollPrice(int rollCost) {
        return freeRolls > 0 ? 0 : rollCost;
    }
    public Run afterRoll(int rollCost) {
        int price = rollPrice(rollCost);
        int freeLeft = price == 0 ? freeRolls - 1 : freeRolls;
        return new Run(runId, seed, classCode, round, hearts, trophies, gold - price, status, phase, economy, shopRolls + 1, freeLeft,
                lastBot, subclass);
    }
    private static void requireWithin(String field, int value, int max) {
        if (value < 0 || value > max) {
            throw new IllegalArgumentException(field + " must be 0.." + max + ": " + value);
        }
    }
}
