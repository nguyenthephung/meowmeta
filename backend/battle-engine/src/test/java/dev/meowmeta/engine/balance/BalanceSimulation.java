package dev.meowmeta.engine.balance;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.BotRoster;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.BotTier;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Subclass;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.Hp;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * BALANCE_NOTES 3: every ordered pair of distinct classes fights {@link #SEEDS_PER_PAIR} seeded battles per measured Round,
 * each side using the first {@code bots.json} template of its class for the Round's {@link BotTier}. At the Subclass Rounds each
 * Subclass also fights the other classes with its relic in place of its class template's relic.
 */
final class BalanceSimulation {
    static final List<Integer> ROUNDS = List.of(1, 5, 10, 15);
    static final List<Integer> SUBCLASS_ROUNDS = List.of(5, 10);
    static final int SEEDS_PER_PAIR = 200;
    static final int HALF_PERMILLE = 500;
    private static final int SUBCLASS_PAIR_OFFSET = 1_000;

    record PairResult(ClassCode left, ClassCode right, int battles, int leftWins, int rightWins, int draws, long totalTicks, int maxTicks) {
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
        int maxTicks() {
            return pairs.stream().mapToInt(PairResult::maxTicks).max().orElseThrow();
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

    /** One Subclass's wins against the same-tier templates of the other three classes, both seat orders, draws as non-wins. */
    record SubclassResult(int round, Subclass subclass, int battles, int wins, Map<ClassCode, Integer> winsByRival) {
        SubclassResult {
            winsByRival = Map.copyOf(winsByRival);
        }
        int winPermille() {
            return Math.toIntExact(1_000L * wins / battles);
        }
        int winPermille(ClassCode rival) {
            return Math.toIntExact(1_000L * winsByRival.get(rival) * (ClassCode.values().length - 1) / battles);
        }
        List<ClassCode> beaten() {
            return Arrays.stream(ClassCode.values())
                    .filter(rival -> rival != subclass.classCode() && winPermille(rival) > HALF_PERMILLE)
                    .toList();
        }
    }

    private BalanceSimulation() {
    }

    static List<RoundResult> run(Catalog catalog, BotRoster roster) {
        return ROUNDS.stream().map(round -> round(catalog, roster, round)).toList();
    }

    static List<SubclassResult> subclasses(Catalog catalog, BotRoster roster) {
        List<SubclassResult> results = new ArrayList<>();
        Set<ItemCode> relics = catalog.subclasses().stream().map(Subclass::relic).collect(Collectors.toSet());
        for (int round : SUBCLASS_ROUNDS) {
            Hp maxHp = catalog.rules().heroHp().maxHp(round);
            BotTier tier = BotTier.forRound(round);
            for (int index = 0; index < catalog.subclasses().size(); index++) {
                Subclass subclass = catalog.subclasses().get(index);
                Loadout hero = Loadout.ofBot(withRelic(roster.templates(subclass.classCode(), tier).getFirst(), relic(catalog, subclass), relics), maxHp);
                int wins = 0;
                int battles = 0;
                Map<ClassCode, Integer> winsByRival = new EnumMap<>(ClassCode.class);
                for (ClassCode rival : ClassCode.values()) {
                    if (rival == subclass.classCode()) {
                        continue;
                    }
                    Loadout opponent = loadout(roster, rival, tier, maxHp);
                    int pairIndex = SUBCLASS_PAIR_OFFSET + index * ClassCode.values().length * 2 + rival.ordinal() * 2;
                    PairResult asLeft = pair(catalog, round, pairIndex, hero, opponent);
                    PairResult asRight = pair(catalog, round, pairIndex + 1, opponent, hero);
                    wins += asLeft.leftWins() + asRight.rightWins();
                    winsByRival.put(rival, asLeft.leftWins() + asRight.rightWins());
                    battles += asLeft.battles() + asRight.battles();
                }
                results.add(new SubclassResult(round, subclass, battles, wins, winsByRival));
            }
        }
        return results;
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

    private static BotTemplate withRelic(BotTemplate template, Item relic, Set<ItemCode> relics) {
        List<BotTemplate.BotItem> items = template.items().stream()
                .map(item -> relics.contains(item.item().code()) ? new BotTemplate.BotItem(relic, item.rotation(), item.anchor()) : item)
                .toList();
        return new BotTemplate(template.code(), template.classCode(), template.tier(), template.bags(), items);
    }

    private static Item relic(Catalog catalog, Subclass subclass) {
        return catalog.items().stream().filter(item -> item.code().equals(subclass.relic())).findFirst().orElseThrow();
    }

    private static Loadout loadout(BotRoster roster, ClassCode classCode, BotTier tier, Hp maxHp) {
        BotTemplate template = roster.templates(classCode, tier).getFirst();
        return Loadout.ofBot(template, maxHp);
    }

    private static PairResult pair(Catalog catalog, int round, int pairIndex, Loadout left, Loadout right) {
        BattleRules rules = BattleRules.of(catalog);
        int leftWins = 0;
        int rightWins = 0;
        int draws = 0;
        long totalTicks = 0;
        int maxTicks = 0;
        for (int index = 0; index < SEEDS_PER_PAIR; index++) {
            List<BattleEvent> events = BattleSimulator.simulate(rules, subSeed(round, pairIndex, index), left, right);
            BattleEnded ended = (BattleEnded) events.getLast();
            totalTicks += ended.tick().value();
            maxTicks = Math.max(maxTicks, ended.tick().value());
            switch (ended.winner()) {
                case LEFT -> leftWins++;
                case RIGHT -> rightWins++;
                case DRAW -> draws++;
            }
        }
        return new PairResult(left.classCode(), right.classCode(), SEEDS_PER_PAIR, leftWins, rightWins, draws, totalTicks, maxTicks);
    }
}
