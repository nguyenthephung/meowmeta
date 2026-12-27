package dev.meowmeta.engine.balance;

import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.BotRoster;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.BotTier;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * BALANCE_NOTES 3: every ordered pair of distinct classes fights {@link #SEEDS_PER_PAIR} seeded battles per measured Round,
 * each side using the first {@code bots.json} template of its class for the Round's {@link BotTier}.
 */
final class BalanceSimulation {
    static final List<Integer> ROUNDS = List.of(1, 5, 10);
    static final int SEEDS_PER_PAIR = 200;
    static final int HALF_PERMILLE = 500;

    record PairResult(ClassCode left, ClassCode right, int battles, int leftWins, int rightWins, int draws, long totalTicks) {
        int leftWinPermille() {
            return Math.toIntExact(1_000L * leftWins / battles);
        }
    }

    record RoundResult(int round, Hp maxHp, List<PairResult> pairs) {
        RoundResult {
            pairs = List.copyOf(pairs);
        }
        int battles() {
            return pairs.stream().mapToInt(PairResult::battles).sum();
        }
        int meanTicks() {
            return Math.toIntExact(pairs.stream().mapToLong(PairResult::totalTicks).sum() / battles());
        }
        int drawPermille() {
            return Math.toIntExact(1_000L * pairs.stream().mapToInt(PairResult::draws).sum() / battles());
        }
        /** Win rate of {@code hero} against {@code rival} over both seat orders combined; draws count as non-wins. */
        int winPermille(ClassCode hero, ClassCode rival) {
            int wins = 0;
            int battles = 0;
            for (PairResult pair : pairs) {
                if (pair.left() == hero && pair.right() == rival) {
                    wins += pair.leftWins();
                    battles += pair.battles();
                } else if (pair.left() == rival && pair.right() == hero) {
                    wins += pair.rightWins();
                    battles += pair.battles();
                }
            }
            return Math.toIntExact(1_000L * wins / battles);
        }
        List<ClassCode> beatenBy(ClassCode hero) {
            return Arrays.stream(ClassCode.values())
                    .filter(rival -> rival != hero && winPermille(hero, rival) > HALF_PERMILLE)
                    .toList();
        }
    }

    private BalanceSimulation() {
    }

    static List<RoundResult> run(Catalog catalog, BotRoster roster) {
        return ROUNDS.stream().map(round -> round(catalog, roster, round)).toList();
    }

    /** Seed of battle {@code index} of the ordered pair: first draw of {@code SeededRng(round x 2^32 + pairIndex x 2^16 + index)}. */
    static long subSeed(int round, int pairIndex, int index) {
        long tag = ((long) round << 32) + ((long) pairIndex << 16) + index;
        return new SeededRng(tag).next();
    }

    private static RoundResult round(Catalog catalog, BotRoster roster, int round) {
        Hp maxHp = catalog.rules().heroHp().maxHp(round);
        BotTier tier = BotTier.forRound(round);
        List<PairResult> pairs = new ArrayList<>();
        for (ClassCode left : ClassCode.values()) {
            for (ClassCode right : ClassCode.values()) {
                if (left != right) {
                    pairs.add(pair(catalog, round, left.ordinal() * ClassCode.values().length + right.ordinal(),
                            loadout(roster, left, tier, maxHp), loadout(roster, right, tier, maxHp)));
                }
            }
        }
        return new RoundResult(round, maxHp, pairs);
    }

    private static Loadout loadout(BotRoster roster, ClassCode classCode, BotTier tier, Hp maxHp) {
        BotTemplate template = roster.templates(classCode, tier).getFirst();
        return Loadout.ofBot(template, maxHp);
    }

    private static PairResult pair(Catalog catalog, int round, int pairIndex, Loadout left, Loadout right) {
        int leftWins = 0;
        int rightWins = 0;
        int draws = 0;
        long totalTicks = 0;
        for (int index = 0; index < SEEDS_PER_PAIR; index++) {
            List<BattleEvent> events = BattleSimulator.simulate(catalog.rules(), subSeed(round, pairIndex, index), left, right);
            BattleEnded ended = (BattleEnded) events.getLast();
            totalTicks += ended.tick().value();
            switch (ended.winner()) {
                case LEFT -> leftWins++;
                case RIGHT -> rightWins++;
                case DRAW -> draws++;
            }
        }
        return new PairResult(left.classCode(), right.classCode(), SEEDS_PER_PAIR, leftWins, rightWins, draws, totalTicks);
    }
}
