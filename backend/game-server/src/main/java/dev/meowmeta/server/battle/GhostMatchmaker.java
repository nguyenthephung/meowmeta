package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunSeed;
import java.util.Objects;
import org.springframework.stereotype.Component;
/** GDD 1.3 Ghost Matchmaking with Bot Fallback. */
@Component
class GhostMatchmaker {
    /** {@code Opponent.kind} in {@code docs/API_CONTRACT.yaml}. */
    enum Kind {
        GHOST, BOT
    }
    record Opponent(Kind kind, Loadout loadout) {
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
    void store(GhostSnapshot ghost) {
        ghosts.insert(ghost);
    }
    /**
     * One draw of {@code SeededRng(subSeed(2, round, 0))}: candidate {@code draw mod n} among the {@code n} ghosts of the
     * round from other runs, oldest first, or with none a BOT of class {@code draw mod 4} in {@code ClassCode} order.
     */
    Opponent match(Run fighter) {
        long draw = new SeededRng(fighter.seed().subSeed(RunSeed.Domain.MATCHMAKING, fighter.round(), 0)).next();
        int candidates = ghosts.countCandidates(fighter.round(), fighter.runId());
        if (candidates > 0) {
            GhostSnapshot ghost = ghosts.candidate(fighter.round(), fighter.runId(), pick(draw, candidates));
            return new Opponent(Kind.GHOST, loadouts.ghost(ghost));
        }
        return new Opponent(Kind.BOT, bots.bot(BOT_CLASSES[pick(draw, BOT_CLASSES.length)], fighter.round()));
    }
    private static int pick(long draw, int n) {
        return (int) Long.remainderUnsigned(draw, n);
    }
}
