package dev.meowmeta.engine.balance;

import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.BotRoster;
import dev.meowmeta.engine.catalog.Catalog;
import dev.meowmeta.engine.catalog.CatalogLoader;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Rules;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.IntSummaryStatistics;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

class BalanceKpiTest {
    private static final Path CATALOG_DIR = Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("catalog");
    private static final Path REPORT = Path.of(System.getProperty("meowmeta.balanceReportDir")).resolve("kpi.md");
    private static final int EARLY_MIN_MEAN_TICKS = 160;
    private static final int EARLY_MAX_MEAN_TICKS = 240;
    private static final int LATE_MIN_MEAN_TICKS = 180;
    private static final int LATE_MAX_MEAN_TICKS = 280;
    private static final int MAX_DRAW_PERMILLE_EXCLUSIVE = 50;
    private static final int MIN_CLASSES_BEATEN = 1;
    private static final int MAX_CLASSES_BEATEN = 2;
    private static final int MAX_SIBLING_WIN_SPREAD_PERMILLE = 150;
    @Test
    @Timeout(value = 240, unit = TimeUnit.SECONDS)
    void phase65_roundsOneFiveTenFifteenMeetAllKpis() throws IOException {
        Catalog catalog = CatalogLoader.load(CATALOG_DIR);
        BotRoster roster = CatalogLoader.loadBots(CATALOG_DIR, catalog);
        List<BalanceSimulation.RoundResult> rounds = BalanceSimulation.run(catalog, roster);
        List<BalanceSimulation.SubclassResult> subclasses = BalanceSimulation.subclasses(catalog, roster);
        String report = report(catalog.rules(), rounds, subclasses);
        Files.createDirectories(REPORT.getParent());
        Files.writeString(REPORT, report, StandardCharsets.UTF_8);
        SoftAssertions kpi = new SoftAssertions();
        for (BalanceSimulation.RoundResult round : rounds) {
            kpi.assertThat(round.drawPermille()).as("Round %d DRAW permille", round.round()).isLessThan(MAX_DRAW_PERMILLE_EXCLUSIVE);
            kpi.assertThat(round.maxTicks()).as("Round %d longest battle ticks", round.round()).isLessThanOrEqualTo(EngineLimits.MAX_TICKS);
            int minTicks = round.round() >= 10 ? LATE_MIN_MEAN_TICKS : EARLY_MIN_MEAN_TICKS;
            int maxTicks = round.round() >= 10 ? LATE_MAX_MEAN_TICKS : EARLY_MAX_MEAN_TICKS;
            kpi.assertThat(round.meanTicks()).as("Round %d mean battle ticks", round.round()).isBetween(minTicks, maxTicks);
            for (ClassCode hero : ClassCode.values()) {
                kpi.assertThat(round.beatenBy(hero)).as("Round %d classes %s beats", round.round(), hero)
                        .hasSizeBetween(MIN_CLASSES_BEATEN, MAX_CLASSES_BEATEN);
            }
        }
        for (BalanceSimulation.SubclassResult subclass : subclasses) {
            kpi.assertThat(subclass.beaten()).as("Round %d classes subclass %s beats", subclass.round(), subclass.subclass().code())
                    .hasSizeLessThanOrEqualTo(MAX_CLASSES_BEATEN);
        }
        siblingsByRoundAndClass(subclasses).forEach((round, byClass) -> byClass.forEach((classCode, siblings) -> {
            IntSummaryStatistics winPermilles = siblings.stream().mapToInt(BalanceSimulation.SubclassResult::winPermille).summaryStatistics();
            kpi.assertThat(winPermilles.getMax() - winPermilles.getMin())
                    .as("Round %d %s sibling subclass win permille spread %s", round, classCode, winRates(siblings))
                    .isLessThanOrEqualTo(MAX_SIBLING_WIN_SPREAD_PERMILLE);
        }));
        kpi.assertAll();
        assertThat(REPORT).exists();
    }

    private static Map<Integer, Map<ClassCode, List<BalanceSimulation.SubclassResult>>> siblingsByRoundAndClass(
            List<BalanceSimulation.SubclassResult> subclasses) {
        return subclasses.stream().collect(Collectors.groupingBy(BalanceSimulation.SubclassResult::round, TreeMap::new,
                Collectors.groupingBy(subclass -> subclass.subclass().classCode(), () -> new EnumMap<>(ClassCode.class), Collectors.toList())));
    }

    private static String winRates(List<BalanceSimulation.SubclassResult> siblings) {
        return siblings.stream().map(subclass -> subclass.subclass().code() + " " + percent(subclass.winPermille()))
                .collect(Collectors.joining(", "));
    }

    private static String report(Rules rules, List<BalanceSimulation.RoundResult> rounds, List<BalanceSimulation.SubclassResult> subclasses) {
        StringBuilder out = new StringBuilder("# Balance KPI\n\n");
        out.append(String.format(Locale.ROOT,
                "heroHp base %d, earlyRounds %d, earlyPerRound %d, latePerRound %d; fatigue startTick %d; %d seeds per ordered class pair%n%n",
                rules.heroHp().base(), rules.heroHp().earlyRounds(), rules.heroHp().earlyPerRound(), rules.heroHp().latePerRound(),
                rules.fatigue().startTick().value(), BalanceSimulation.SEEDS_PER_PAIR));
        out.append("| Round | Max HP | Battles | Mean ticks | Max ticks | DRAW |\n|:-:|:-:|:-:|:-:|:-:|:-:|\n");
        for (BalanceSimulation.RoundResult round : rounds) {
            out.append(String.format(Locale.ROOT, "| %d | %d | %d | %d | %d | %s |%n", round.round(), round.maxHp().value(),
                    round.battles(), round.meanTicks(), round.maxTicks(), percent(round.drawPermille())));
        }
        out.append("\n| Round | Class | Beats | Win rate vs CHAOS / RICH / EMO / TECH |\n|:-:|:--|:--|:--|\n");
        for (BalanceSimulation.RoundResult round : rounds) {
            for (ClassCode hero : ClassCode.values()) {
                String rates = Arrays.stream(ClassCode.values())
                        .map(rival -> rival == hero ? "-" : percent(round.winPermille(hero, rival)))
                        .collect(Collectors.joining(" / "));
                out.append(String.format(Locale.ROOT, "| %d | %s | %s | %s |%n", round.round(), hero, round.beatenBy(hero), rates));
            }
        }
        out.append("\n| Round | Left | Right | Left wins | Right wins | DRAW | Left win rate | Mean ticks |\n")
                .append("|:-:|:--|:--|:-:|:-:|:-:|:-:|:-:|\n");
        for (BalanceSimulation.RoundResult round : rounds) {
            for (BalanceSimulation.PairResult pair : round.pairs()) {
                out.append(String.format(Locale.ROOT, "| %d | %s | %s | %d | %d | %d | %s | %d |%n",
                        round.round(), pair.left(), pair.right(), pair.leftWins(), pair.rightWins(), pair.draws(),
                        percent(pair.leftWinPermille()), pair.totalTicks() / pair.battles()));
            }
        }
        out.append("\n| Round | Subclass | Class | Battles | Win rate vs the other classes | Beats | vs CHAOS / RICH / EMO / TECH |\n")
                .append("|:-:|:--|:--|:-:|:-:|:--|:--|\n");
        for (BalanceSimulation.SubclassResult subclass : subclasses) {
            String rates = Arrays.stream(ClassCode.values())
                    .map(rival -> rival == subclass.subclass().classCode() ? "-" : percent(subclass.winPermille(rival)))
                    .collect(Collectors.joining(" / "));
            out.append(String.format(Locale.ROOT, "| %d | %s | %s | %d | %s | %s | %s |%n", subclass.round(), subclass.subclass().code(),
                    subclass.subclass().classCode(), subclass.battles(), percent(subclass.winPermille()), subclass.beaten(), rates));
        }
        return out.toString();
    }

    private static String percent(int permille) {
        return String.format(Locale.ROOT, "%d.%d%%", permille / 10, permille % 10);
    }
}
