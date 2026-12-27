package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.catalog.BotTier;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.stereotype.Component;
/** GDD 1.3 Bot Fallback: a {@code bots.json} template of the Round's tier, never the template of the run's previous BOT battle. */
@Component
class BotGhostFactory {
    record Bot(BotTemplate template, Loadout loadout) {
        Bot {
            Objects.requireNonNull(template, "template");
            Objects.requireNonNull(loadout, "loadout");
        }
    }
    private final GameCatalog catalog;
    BotGhostFactory(GameCatalog catalog) {
        this.catalog = catalog;
    }
    Bot bot(Round round, Optional<BotTemplate.Code> previousBot, long draw) {
        BotTier tier = BotTier.forRound(round.value());
        List<BotTemplate> pool = catalog.bots().templates().stream()
                .filter(template -> template.tier() == tier)
                .filter(template -> previousBot.filter(template.code()::equals).isEmpty())
                .toList();
        BotTemplate template = pool.get(GhostMatchmaker.pick(draw, pool.size()));
        return new Bot(template, Loadout.ofBot(template, round.heroMaxHp(catalog.catalog().rules().heroHp())));
    }
}
