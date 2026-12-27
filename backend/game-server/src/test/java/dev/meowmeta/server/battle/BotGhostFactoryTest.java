package dev.meowmeta.server.battle;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.BotTier;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import java.nio.file.Path;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
class BotGhostFactoryTest {
    private static final GameCatalog CATALOG = GameCatalog.load(Path.of("../../catalog"));
    private static final BotGhostFactory FACTORY = new BotGhostFactory(CATALOG);
    @ParameterizedTest
    @CsvSource({"3, 0, CHAOS_EARLY", "3, 3, TECH_EARLY", "5, 1, RICH_MID", "10, 6, EMO_MID", "11, 7, TECH_LATE", "18, 4, CHAOS_LATE"})
    void t0b_gdd1_3_withNoPreviousBotTheBotIsTemplateDrawModFourOfTheRoundTierInBotsJsonOrder(int round, long draw, String code) {
        BotGhostFactory.Bot bot = FACTORY.bot(new Round(round), Optional.empty(), draw);
        assertThat(bot.template().code().value()).isEqualTo(code);
        assertThat(bot.template().tier()).isEqualTo(BotTier.forRound(round));
        assertThat(bot.loadout().classCode()).isEqualTo(bot.template().classCode());
        assertThat(bot.loadout().maxHp()).isEqualTo(new Round(round).heroMaxHp(CATALOG.catalog().rules().heroHp()));
    }
    @ParameterizedTest
    @CsvSource({"0, RICH_MID", "1, EMO_MID", "2, TECH_MID", "3, RICH_MID"})
    void t0b_gdd1_3_theTemplateOfThePreviousBotBattleLeavesThePoolAndTheRestKeepBotsJsonOrder(long draw, String code) {
        Optional<BotTemplate.Code> previous = Optional.of(new BotTemplate.Code("CHAOS_MID"));
        assertThat(FACTORY.bot(new Round(7), previous, draw).template().code().value()).isEqualTo(code);
    }
    @Test
    void t0b_gdd1_3_aPreviousBotOfAnotherTierLeavesTheFullTierOfFourInThePool() {
        Optional<BotTemplate.Code> previous = Optional.of(new BotTemplate.Code("CHAOS_EARLY"));
        assertThat(FACTORY.bot(new Round(5), previous, 0).template().code().value()).isEqualTo("CHAOS_MID");
    }
    @Test
    void t0b_gdd1_3_twentyConsecutiveBotBattlesNeverMeetTheSameTemplateTwiceInARow() {
        SeededRng draws = new SeededRng(20_260_105L);
        Optional<BotTemplate.Code> previous = Optional.empty();
        for (int battle = 0; battle < 20; battle++) {
            Round round = new Round(3 + battle % 2);
            BotTemplate template = FACTORY.bot(round, previous, draws.next()).template();
            assertThat(Optional.of(template.code())).as("battle " + battle).isNotEqualTo(previous);
            previous = Optional.of(template.code());
        }
    }
}
