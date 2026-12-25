package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunSeed;
import java.util.Objects;
import org.springframework.stereotype.Component;
@Component
class GhostMatchmaker {
    record Opponent(BattleReplay.Opponent.Kind kind, Loadout loadout) {
        Opponent {
            Objects.requireNonNull(kind, "kind");
            Objects.requireNonNull(loadout, "loadout");
        }
    }
    private static final ClassCode[] BOT_CLASSES = ClassCode.values();
    private final GhostRepository ghosts;
    private final LoadoutMapper loadouts;
    private final BotGhostFactory bots;
    GhostMatchmaker(GhostRepository ghosts, LoadoutMapper loadouts, BotGhostFactory bots) {
        this.ghosts = ghosts;
        this.loadouts = loadouts;
        this.bots = bots;
    }
    Opponent match(Run fighter) {
        long draw = new SeededRng(fighter.seed().subSeed(RunSeed.Domain.MATCHMAKING, fighter.round(), 0)).next();
        int candidates = ghosts.countCandidates(fighter.round(), fighter.runId());
        if (candidates > 0) {
            GhostSnapshot ghost = ghosts.candidate(fighter.round(), fighter.runId(), pick(draw, candidates));
            return new Opponent(BattleReplay.Opponent.Kind.GHOST, loadouts.ghost(ghost));
        }
        return new Opponent(BattleReplay.Opponent.Kind.BOT, bots.bot(BOT_CLASSES[pick(draw, BOT_CLASSES.length)], fighter.round()));
    }
    private static int pick(long draw, int n) {
        return (int) Long.remainderUnsigned(draw, n);
    }
}
