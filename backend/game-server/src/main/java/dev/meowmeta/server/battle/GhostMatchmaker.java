package dev.meowmeta.server.battle;

import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.BotTemplate;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunSeed;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class GhostMatchmaker {
    sealed interface Opponent {
        Loadout loadout();

        record Ghost(Loadout loadout) implements Opponent {
            public Ghost {
                Objects.requireNonNull(loadout, "loadout");
            }
        }

        record Bot(BotTemplate.Code template, Loadout loadout) implements Opponent {
            public Bot {
                Objects.requireNonNull(template, "template");
                Objects.requireNonNull(loadout, "loadout");
            }
        }

        default BattleReplay.Opponent.Kind kind() {
            return switch (this) {
                case Ghost ghost -> BattleReplay.Opponent.Kind.GHOST;
                case Bot bot -> BattleReplay.Opponent.Kind.BOT;
            };
        }

        default Optional<BotTemplate.Code> botTemplate() {
            return switch (this) {
                case Ghost ghost -> Optional.empty();
                case Bot bot -> Optional.of(bot.template());
            };
        }
    }

    private static final int MAX_TROPHY_GAP = 1;
    private final GhostRepository ghosts;
    private final LoadoutMapper loadouts;
    private final BotGhostFactory bots;
    private final String balanceVersion;

    GhostMatchmaker(
            GhostRepository ghosts,
            LoadoutMapper loadouts,
            BotGhostFactory bots,
            @Value("${meowmeta.balance-version:6.5}") String balanceVersion) {
        this.ghosts = ghosts;
        this.loadouts = loadouts;
        this.bots = bots;
        this.balanceVersion = Objects.requireNonNull(balanceVersion, "balanceVersion");
    }

    Opponent match(Run fighter) {
        long draw = new SeededRng(fighter.seed().subSeed(RunSeed.Domain.MATCHMAKING, fighter.round(), 0)).next();
        List<GhostRepository.Candidates> pools = List.of(
                GhostRepository.Candidates.nearTrophies(balanceVersion, fighter.round(), fighter.runId(), fighter.trophies(), MAX_TROPHY_GAP),
                GhostRepository.Candidates.sameRound(balanceVersion, fighter.round(), fighter.runId()),
                GhostRepository.Candidates.adjacentRounds(balanceVersion, fighter.round(), fighter.runId()));
        for (GhostRepository.Candidates pool : pools) {
            int candidates = ghosts.count(pool);
            if (candidates > 0) {
                return new Opponent.Ghost(loadouts.ghost(ghosts.candidate(pool, pick(draw, candidates))));
            }
        }
        BotGhostFactory.Bot bot = bots.bot(fighter.round(), fighter.lastBot(), draw);
        return new Opponent.Bot(bot.template().code(), bot.loadout());
    }

    static int pick(long draw, int n) {
        return (int) Long.remainderUnsigned(draw, n);
    }
}
