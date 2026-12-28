package dev.meowmeta.server.battle;
import dev.meowmeta.engine.battle.BattleRules;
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
import tools.jackson.databind.json.JsonMapper;
@Service
class BattleService {
    private final GameCatalog catalog;
    private final RunService runs;
    private final LoadoutMapper loadouts;
    private final GhostRepository ghosts;
    private final GhostMatchmaker matchmaker;
    private final PostBattleCraft craft;
    private final ShopRoller roller;
    private final ReplayRepository replays;
    private final JsonMapper json;
    BattleService(GameCatalog catalog, RunService runs, LoadoutMapper loadouts, GhostRepository ghosts, GhostMatchmaker matchmaker,
            PostBattleCraft craft, ShopRoller roller, ReplayRepository replays, JsonMapper json) {
        this.catalog = catalog;
        this.runs = runs;
        this.loadouts = loadouts;
        this.ghosts = ghosts;
        this.matchmaker = matchmaker;
        this.craft = craft;
        this.roller = roller;
        this.replays = replays;
        this.json = json;
    }
    String fight(RunId runId) {
        RunSnapshot atFight = runs.inShopPhase(runId);
        Run run = atFight.run();
        Run afterShopEnd = run.withGold(run.gold() + ShopGoldEffects.shopEnd(loadouts.player(atFight)));
        RunSnapshot fighting = atFight.with(afterShopEnd);
        Loadout player = loadouts.player(fighting);
        ghosts.insert(GhostSnapshot.of(fighting));
        GhostMatchmaker.Opponent opponent = matchmaker.match(run);
        long battleSeed = run.seed().subSeed(RunSeed.Domain.BATTLE, run.round(), 0);
        List<BattleEvent> events = BattleSimulator.simulate(BattleRules.of(catalog.catalog()), battleSeed, player, opponent.loadout());
        BattleEnded ended = battleEnded(events);
        BattleOutcome outcome = BattleOutcome.forLeftSide(ended.winner());
        PostBattleCraft.Crafted crafted = craft.craft(fighting);
        RunSnapshot after = switch (RoundProgression.afterBattle(afterShopEnd, outcome, catalog.catalog().rules().economy())) {
            case RoundProgression.RoundResult.NextRound next ->
                    openShop(crafted.snapshot().with(next.run().withLastBot(opponent.botTemplate())));
            case RoundProgression.RoundResult.RunEnded runEnded -> crafted.snapshot().with(runEnded.run().withLastBot(opponent.botTemplate()));
        };
        runs.save(after);
        BattleId battleId = BattleId.random();
        BattleReplay replay = new BattleReplay(
                battleId.toString(),
                runId.toString(),
                run.round().value(),
                Long.toString(battleSeed),
                new BattleReplay.Opponent(opponent.kind(), opponent.loadout().classCode().name()),
                json.readTree(BattleEventJson.write(events)),
                json.readTree(BattleEventJson.writeSummary(ended.combatStatsSummary())),
                crafted.results(),
                outcome,
                outcome.trophiesWon(),
                after.run().hearts(),
                after.run().status());
        String replayJson = json.writeValueAsString(replay);
        replays.insert(battleId, runId, run.round(), replayJson);
        return replayJson;
    }
    private RunSnapshot openShop(RunSnapshot nextRound) {
        Run run = nextRound.run();
        Loadout player = loadouts.player(nextRound);
        int shopStart = ShopGoldEffects.shopStart(player);
        return nextRound.with(run.withGold(run.gold() + shopStart))
                .withShop(roller.reopen(run.classCode(), run.round(), run.seed(), nextRound.shop(), ShopGoldEffects.onSaleBonus(player)));
    }
    private static BattleEnded battleEnded(List<BattleEvent> events) {
        if (events.getLast() instanceof BattleEnded ended) {
            return ended;
        }
        throw new IllegalStateException("battle-engine ended a battle without BattleEnded: " + events.getLast());
    }
}
