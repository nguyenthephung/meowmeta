package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.StarterLayout;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;
@Component
class BotGhostFactory {
    private static final String BOT_INSTANCE_PREFIX = "botpiece";
    private final GameCatalog catalog;
    BotGhostFactory(GameCatalog catalog) {
        this.catalog = catalog;
    }
    Loadout bot(ClassCode classCode, Round round) {
        AtomicInteger next = new AtomicInteger();
        StarterLayout.Starter starter = StarterLayout.of(catalog, catalog.heroClass(classCode),
                () -> new InstanceId(BOT_INSTANCE_PREFIX + next.getAndIncrement()));
        return Loadout.of(classCode, round.heroMaxHp(catalog.catalog().rules().heroHp()), starter.bags(), starter.items());
    }
}
