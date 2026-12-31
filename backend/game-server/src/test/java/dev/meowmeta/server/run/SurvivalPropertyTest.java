package dev.meowmeta.server.run;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.server.catalog.GameCatalog;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.Size;
class SurvivalPropertyTest {
    private static final Rules RULES = GameCatalog.load(Path.of("../../catalog")).catalog().rules();
    private static final int LAST_ROUND = 18;
    @Property
    void t3_n2_aRunThatChoseSurvivalAlwaysEndsInVictoryAtRound18OrAtZeroHearts(
            @ForAll ClassCode classCode,
            @ForAll @IntRange(min = 10, max = 17) int victoryRound,
            @ForAll @IntRange(min = 1, max = 5) int hearts,
            @ForAll @IntRange(min = 0, max = 200) int gold,
            @ForAll @Size(LAST_ROUND) List<BattleOutcome> outcomes) {
        Run standard = new Run(RunId.random(), new RunSeed(victoryRound), classCode, new Round(victoryRound), hearts, 9, gold,
                RunStatus.IN_PROGRESS, RunPhase.SHOP, RunEconomy.START, 0, 0, 0, Optional.empty(), Optional.of(new SubclassCode("PICKED")));
        RoundProgression.RoundResult tenth = RoundProgression.afterBattle(standard, BattleOutcome.WIN, RULES);
        assertThat(tenth).isInstanceOf(RoundProgression.RoundResult.VictoryChoice.class);
        Run run = RoundProgression.survival(tenth.run(), RULES.economy());
        for (BattleOutcome outcome : outcomes) {
            assertThat(run.status()).isEqualTo(RunStatus.SURVIVAL);
            assertThat(run.phase()).isEqualTo(RunPhase.SHOP);
            RoundProgression.RoundResult result = RoundProgression.afterBattle(run, outcome, RULES);
            switch (result) {
                case RoundProgression.RoundResult.NextRound next -> {
                    assertThat(next.run().round().value()).isEqualTo(run.round().value() + 1);
                    run = next.run();
                }
                case RoundProgression.RoundResult.RunEnded ended -> {
                    assertThat(ended.run().status()).isEqualTo(RunStatus.VICTORY);
                    assertThat(ended.run().phase()).isEqualTo(RunPhase.ENDED);
                    assertThat(ended.run().round().isLast() || ended.run().hearts() == 0).isTrue();
                    assertThat(ended.run().round()).isEqualTo(run.round());
                    return;
                }
                case RoundProgression.RoundResult.SubclassSelect select -> throw new AssertionError("Survival reopened the Subclass pick: " + select);
                case RoundProgression.RoundResult.VictoryChoice choice -> throw new AssertionError("Survival reopened the Victory choice: " + choice);
            }
        }
        throw new AssertionError("Survival did not end within " + LAST_ROUND + " battles: " + run);
    }
}
