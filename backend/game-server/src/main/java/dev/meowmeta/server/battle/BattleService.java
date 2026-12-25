package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleEventJson;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.RoundProgression;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.run.RunSnapshot;
import dev.meowmeta.server.shop.ShopRoller;
import java.util.List;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
/**
 * STATECHART 1 {@code Shop -> Battle -> PostBattleCraft -> RoundResult}: SHOP_END, ghost snapshot, matchmaking, the
 * battle-engine simulation, the D2 auto-craft, then the next round's gold, SHOP_START and shop, or the end of the run.
 */
@Service
class BattleService {
    private static final String COMBAT_STATS_SUMMARY = "combatStatsSummary";
    private final GameCatalog catalog;
    private final RunService runs;
    private final LoadoutMapper loadouts;
    private final GhostMatchmaker matchmaker;
    private final PostBattleCraft craft;
    private final ShopRoller roller;
    private final ReplayRepository replays;
    private final JsonMapper json;
    BattleService(GameCatalog catalog, RunService runs, LoadoutMapper loadouts, GhostMatchmaker matchmaker, PostBattleCraft craft,
            ShopRoller roller, ReplayRepository replays, JsonMapper json) {
        this.catalog = catalog;
        this.runs = runs;
        this.loadouts = loadouts;
        this.matchmaker = matchmaker;
        this.craft = craft;
        this.roller = roller;
        this.replays = replays;
        this.json = json;
    }
    BattleReplay fight(RunId runId) {
        RunSnapshot atFight = runs.inShopPhase(runId);
        Run run = atFight.run();
        Loadout player = loadouts.player(atFight);
        Run afterShopEnd = run.withGold(run.gold() + ShopGoldEffects.shopEnd(player));
        matchmaker.store(GhostSnapshot.of(atFight));
        GhostMatchmaker.Opponent opponent = matchmaker.match(run);
        long battleSeed = run.seed().subSeed(RunSeed.Domain.BATTLE, run.round(), 0);
        List<BattleEvent> events = BattleSimulator.simulate(catalog.catalog().rules(), battleSeed, player, opponent.loadout());
        BattleOutcome outcome = BattleOutcome.of(battleEnded(events).winner());
        PostBattleCraft.Crafted crafted = craft.craft(atFight.with(afterShopEnd));
        RunSnapshot after = switch (RoundProgression.afterBattle(afterShopEnd, outcome)) {
            case RoundProgression.RoundResult.NextRound next -> openShop(crafted.snapshot().with(next.run()));
            case RoundProgression.RoundResult.RunEnded ended -> crafted.snapshot().with(ended.run());
        };
        runs.save(after);
        JsonNode eventsJson = json.readTree(BattleEventJson.write(events));
        BattleId battleId = BattleId.random();
        BattleReplay replay = new BattleReplay(
                battleId.toString(),
                runId.toString(),
                run.round().value(),
                Long.toString(battleSeed),
                new BattleReplay.Opponent(opponent.kind().name(), opponent.loadout().classCode().name()),
                eventsJson,
                eventsJson.get(eventsJson.size() - 1).get(COMBAT_STATS_SUMMARY),
                crafted.results(),
                outcome.name(),
                outcome.trophiesWon(),
                after.run().hearts(),
                after.run().status().name());
        replays.insert(battleId, runId, run.round(), replay);
        return replay;
    }
    /** GDD 2.5: SHOP_START runs after the round gold, on the backpack the auto-craft left; reserved slots keep their offer. */
    private RunSnapshot openShop(RunSnapshot nextRound) {
        Run run = nextRound.run();
        int shopStart = ShopGoldEffects.shopStart(loadouts.player(nextRound));
        return nextRound.with(run.withGold(run.gold() + shopStart))
                .withShop(roller.reopen(run.classCode(), run.round(), run.seed(), nextRound.shop()));
    }
    private static BattleEnded battleEnded(List<BattleEvent> events) {
        if (events.getLast() instanceof BattleEnded ended) {
            return ended;
        }
        throw new IllegalStateException("battle-engine ended a battle without BattleEnded: " + events.getLast());
    }
}
