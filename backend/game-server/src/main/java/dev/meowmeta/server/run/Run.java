package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.server.web.GuestId;
import java.util.Objects;
import java.util.Optional;
/**
 * The scalar state of one run; bounds follow {@code RunState} in {@code docs/API_CONTRACT.yaml}. {@code shopRolls} counts this
 * Round's rolls, free and paid together (GDD 2.5 {@code subSeed(1, round, k)}); {@code paidShopRolls} counts this Round's paid
 * rolls for escalating {@code economy.rollCost}; {@code lastBot} is the template of the previous battle when that battle was a
 * BOT (GDD 1.3); {@code subclass} is the GDD 1.2 pick, kept after its relic is sold; {@code guestId} is the optional soft owner.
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
        int paidShopRolls,
        int freeRolls,
        Optional<BotTemplate.Code> lastBot,
        Optional<SubclassCode> subclass,
        Optional<GuestId> guestId) {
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
        Objects.requireNonNull(guestId, "guestId");
        requireWithin("hearts", hearts, STARTING_HEARTS);
        requireWithin("trophies", trophies, MAX_TROPHIES);
        requireWithin("gold", gold, MAX_GOLD);
        requireWithin("freeRolls", freeRolls, MAX_FREE_ROLLS);
        if (shopRolls < 0) {
            throw new IllegalArgumentException("shopRolls must be non-negative: " + shopRolls);
        }
        if (paidShopRolls < 0 || paidShopRolls > shopRolls) {
            throw new IllegalArgumentException("paidShopRolls must be 0.." + shopRolls + ": " + paidShopRolls);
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
    public Run(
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
            int paidShopRolls,
            int freeRolls,
            Optional<BotTemplate.Code> lastBot,
            Optional<SubclassCode> subclass) {
        this(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls, paidShopRolls,
                freeRolls, lastBot, subclass, Optional.empty());
    }
    public static Run start(RunId runId, RunSeed seed, ClassCode classCode, EconomyRule economy) {
        return start(runId, seed, classCode, economy, Optional.empty());
    }
    public static Run start(RunId runId, RunSeed seed, ClassCode classCode, EconomyRule economy, Optional<GuestId> guestId) {
        RoundIncome income = new RoundIncome(economy.baseGold(Round.FIRST.value()), 0, 0);
        return new Run(runId, seed, classCode, Round.FIRST, STARTING_HEARTS, 0, income.total(), RunStatus.IN_PROGRESS, RunPhase.SHOP,
                RunEconomy.START.credited(income), 0, 0, 0, Optional.empty(), Optional.empty(), guestId);
    }
    public Run withGold(int newGold) {
        return new Run(runId, seed, classCode, round, hearts, trophies, newGold, status, phase, economy, shopRolls, paidShopRolls,
                freeRolls, lastBot, subclass, guestId);
    }
    public Run withLastBot(Optional<BotTemplate.Code> bot) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls, paidShopRolls,
                freeRolls, bot, subclass, guestId);
    }
    public Run withSubclass(SubclassCode picked) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls, paidShopRolls,
                freeRolls, lastBot, Optional.of(picked), guestId);
    }
    public Run afterSubclassPick(SubclassCode picked) {
        if (phase != RunPhase.SUBCLASS_SELECT) {
            throw new IllegalStateException("run " + runId + " picks a subclass only in SUBCLASS_SELECT, not " + phase);
        }
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, RunPhase.SHOP, economy, shopRolls, paidShopRolls,
                freeRolls, lastBot, Optional.of(picked), guestId);
    }
    public Run inPhase(RunPhase changedPhase) {
        return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, changedPhase, economy, shopRolls, paidShopRolls,
                freeRolls, lastBot, subclass, guestId);
    }
    public int paidRollCost(EconomyRule rules) {
        return rules.rollCost(paidShopRolls);
    }
    public int rollPrice(EconomyRule rules) {
        return freeRolls > 0 ? 0 : paidRollCost(rules);
    }
    public Run afterRoll(EconomyRule rules) {
        if (freeRolls > 0) {
            return new Run(runId, seed, classCode, round, hearts, trophies, gold, status, phase, economy, shopRolls + 1,
                    paidShopRolls, freeRolls - 1, lastBot, subclass, guestId);
        }
        int price = paidRollCost(rules);
        return new Run(runId, seed, classCode, round, hearts, trophies, gold - price, status, phase, economy, shopRolls + 1,
                paidShopRolls + 1, freeRolls, lastBot, subclass, guestId);
    }
    private static void requireWithin(String field, int value, int max) {
        if (value < 0 || value > max) {
            throw new IllegalArgumentException(field + " must be 0.." + max + ": " + value);
        }
    }
}
