package dev.meowmeta.engine.balance;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

class BalanceKpiTest {
    private static final Path CATALOG_DIR = Path.of(System.getProperty("meowmeta.backendRoot")).resolveSibling("catalog");
    private static final Path REPORT = Path.of(System.getProperty("meowmeta.balanceReportDir")).resolve("kpi.md");
    private static final int MIN_MEAN_TICKS = 150;
    private static final int MAX_MEAN_TICKS = 250;
    private static final int MAX_DRAW_PERMILLE_EXCLUSIVE = 50;
    private static final int MIN_CLASSES_BEATEN = 1;
    private static final int MAX_CLASSES_BEATEN = 2;
    @Test
    @Timeout(value = 60, unit = TimeUnit.SECONDS)
    void balanceNotes3_roundOneFiveAndTenMeetTheDurationDrawAndRockPaperScissorsKpis() throws IOException {
        Catalog catalog = CatalogLoader.load(CATALOG_DIR);
        BotRoster roster = CatalogLoader.loadBots(CATALOG_DIR, catalog);
        List<BalanceSimulation.RoundResult> rounds = BalanceSimulation.run(catalog, roster);
        String report = report(catalog.rules(), rounds);
        Files.createDirectories(REPORT.getParent());
        Files.writeString(REPORT, report, StandardCharsets.UTF_8);
        SoftAssertions kpi = new SoftAssertions();
        for (BalanceSimulation.RoundResult round : rounds) {
            kpi.assertThat(round.meanTicks()).as("Round %d mean battle ticks", round.round()).isBetween(MIN_MEAN_TICKS, MAX_MEAN_TICKS);
            kpi.assertThat(round.drawPermille()).as("Round %d DRAW permille", round.round()).isLessThan(MAX_DRAW_PERMILLE_EXCLUSIVE);
            for (ClassCode hero : ClassCode.values()) {
                kpi.assertThat(round.beatenBy(hero)).as("Round %d classes %s beats", round.round(), hero)
                        .hasSizeBetween(MIN_CLASSES_BEATEN, MAX_CLASSES_BEATEN);
            }
        }
        kpi.assertAll();
        assertThat(REPORT).exists();
    }

    private static String report(Rules rules, List<BalanceSimulation.RoundResult> rounds) {
        StringBuilder out = new StringBuilder("# Balance KPI\n\n");
        out.append(String.format(Locale.ROOT, "heroHp base %d, perRound %d; fatigue startTick %d; %d seeds per ordered class pair%n%n",
                rules.heroHp().base(), rules.heroHp().perRound(), rules.fatigue().startTick().value(), BalanceSimulation.SEEDS_PER_PAIR));
        out.append("| Round | Max HP | Battles | Mean ticks | DRAW |\n|:-:|:-:|:-:|:-:|:-:|\n");
        for (BalanceSimulation.RoundResult round : rounds) {
            out.append(String.format(Locale.ROOT, "| %d | %d | %d | %d | %s |%n",
                    round.round(), round.maxHp().value(), round.battles(), round.meanTicks(), percent(round.drawPermille())));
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
        return out.toString();
    }

    private static String percent(int permille) {
        return String.format(Locale.ROOT, "%d.%d%%", permille / 10, permille % 10);
    }
}
