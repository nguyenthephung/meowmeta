package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.StarterLayout;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;
/**
 * GDD 1.3 Bot Fallback: {@code STARTER_BACKPACK} at (2,2), the class bag at (6,2), the class starter items laid out by
 * the GDD 2.1 rule, and the Max HP of the round. Bot instance ids are fixed, so the same bot is the same replay input.
 */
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
        return Loadout.of(classCode, round.heroMaxHp(), starter.bags(), starter.items());
    }
}
