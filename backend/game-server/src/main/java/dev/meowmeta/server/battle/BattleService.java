package dev.meowmeta.server.battle;

import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleEventJson;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.analytics.AnalyticsOutbox;
import dev.meowmeta.server.analytics.BattleRecorded;
import dev.meowmeta.server.api.BattleReplay;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.RoundProgression;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.run.RunService;
import dev.meowmeta.server.run.RunSnapshot;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

@Service
class BattleService {
    private final GameCatalog catalog;
    private final RunService runs;
    private final LoadoutMapper loadouts;
    private final GhostRepository ghosts;
    private final GhostSanityGate sanityGate;
    private final GhostMatchmaker matchmaker;
    private final PostBattleCraft craft;
    private final ReplayRepository replays;
    private final AnalyticsOutbox outbox;
    private final Clock clock;
    private final JsonMapper json;
    private final String balanceVersion;

    BattleService(
            GameCatalog catalog,
            RunService runs,
            LoadoutMapper loadouts,
            GhostRepository ghosts,
            GhostSanityGate sanityGate,
            GhostMatchmaker matchmaker,
            PostBattleCraft craft,
            ReplayRepository replays,
            AnalyticsOutbox outbox,
            Clock clock,
            JsonMapper json,
            @Value("${meowmeta.balance-version:6.5}") String balanceVersion) {
        this.catalog = catalog;
        this.runs = runs;
        this.loadouts = loadouts;
        this.ghosts = ghosts;
        this.sanityGate = sanityGate;
        this.matchmaker = matchmaker;
        this.craft = craft;
        this.replays = replays;
        this.outbox = outbox;
        this.clock = clock;
        this.json = json;
        this.balanceVersion = balanceVersion;
    }

    String fight(RunId runId) {
        RunSnapshot atFight = runs.inShopPhase(runId);
        Run run = atFight.run();
        Run afterShopEnd = run.withGold(run.gold() + ShopGoldEffects.shopEnd(loadouts.player(atFight)));
        RunSnapshot fighting = atFight.with(afterShopEnd);
        Loadout player = loadouts.player(fighting);
        GhostSnapshot ghost = GhostSnapshot.of(fighting, balanceVersion);
        if (sanityGate.accepts(ghost)) {
            ghosts.insert(ghost);
        }
        GhostMatchmaker.Opponent opponent = matchmaker.match(run);
        long battleSeed = run.seed().subSeed(RunSeed.Domain.BATTLE, run.round(), 0);
        List<BattleEvent> events = BattleSimulator.simulate(BattleRules.of(catalog.catalog()), battleSeed, player, opponent.loadout());
        BattleEnded ended = battleEnded(events);
        BattleOutcome outcome = BattleOutcome.forLeftSide(ended.winner());
        PostBattleCraft.Crafted crafted = craft.craft(fighting);
        RoundProgression.RoundResult result = RoundProgression.afterBattle(afterShopEnd, outcome, catalog.catalog().rules());
        RunSnapshot recorded = crafted.snapshot().with(result.run().withLastBot(opponent.botTemplate()));
        RunSnapshot after = switch (result) {
            case RoundProgression.RoundResult.NextRound next -> runs.openShop(recorded);
            case RoundProgression.RoundResult.SubclassSelect select -> recorded;
            case RoundProgression.RoundResult.VictoryChoice choice -> recorded;
            case RoundProgression.RoundResult.RunEnded runEnded -> recorded;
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
        outbox.enqueue(BattleRecorded.fromPreCraftLoadout(battleId, fighting, outcome, opponent.kind(), catalog.catalog(), Instant.now(clock)));
        return replayJson;
    }

    private static BattleEnded battleEnded(List<BattleEvent> events) {
        if (events.getLast() instanceof BattleEnded ended) {
            return ended;
        }
        throw new IllegalStateException("battle-engine ended a battle without BattleEnded: " + events.getLast());
    }
}
