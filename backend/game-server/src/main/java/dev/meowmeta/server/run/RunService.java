package dev.meowmeta.server.run;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
@Service
public class RunService {
    private final GameCatalog catalog;
    private final ShopRoller shop;
    private final RunRepository runs;
    private final RunStateMapper mapper;
    private final SecureRandom seeds = new SecureRandom();
    RunService(GameCatalog catalog, ShopRoller shop, RunRepository runs, RunStateMapper mapper) {
        this.catalog = catalog;
        this.shop = shop;
        this.runs = runs;
        this.mapper = mapper;
    }
    /**
     * STATECHART 1 {@code ClassSelect -> Shop}: Round 1 with the GDD 2.1 starter layout, its GDD 2.5 {@code SHOP_START} gold
     * and the GDD 2.5 opening shop.
     */
    public RunState create(ClassCode classCode) {
        Run fresh = Run.start(RunId.random(), new RunSeed(seeds.nextLong()), classCode, catalog.catalog().rules().economy());
        StarterLayout.Starter starter = StarterLayout.of(catalog, catalog.heroClass(classCode), OwnedPiece::newInstanceId);
        Loadout starterGrid = Loadout.of(classCode, fresh.round().heroMaxHp(catalog.catalog().rules().heroHp()), starter.bags(), starter.items());
        Run run = fresh.withGold(fresh.gold() + ShopGoldEffects.shopStart(starterGrid));
        List<OwnedPiece> inventory = new ArrayList<>();
        starter.bags().forEach(bag -> inventory.add(new OwnedPiece(bag.id(), OwnedPiece.Kind.BAG, bag.bag().code(),
                new OwnedPiece.Location.Grid(bag.anchor(), bag.rotation()))));
        starter.items().forEach(item -> inventory.add(new OwnedPiece(item.id(), OwnedPiece.Kind.ITEM, item.code(),
                new OwnedPiece.Location.Grid(item.anchor(), item.rotation()))));
        List<ShopOffer> offers = shop.open(classCode, run.round(), run.seed(), ShopGoldEffects.onSaleBonus(starterGrid));
        List<ShopSlot> slots = IntStream.range(0, offers.size()).mapToObj(index -> ShopSlot.offering(index, offers.get(index))).toList();
        runs.insert(new RunSnapshot(run, inventory, slots, Set.of()));
        return get(run.runId());
    }
    public RunState get(RunId runId) {
        return mapper.toState(snapshot(runId));
    }
    /** Applies {@code change} to the stored run and returns the new state; the caller holds the run lock and transaction. */
    public RunState mutate(RunId runId, UnaryOperator<RunSnapshot> change) {
        RunSnapshot changed = change.apply(inShopPhase(runId));
        runs.save(changed);
        return mapper.toState(changed);
    }
    public RunSnapshot inShopPhase(RunId runId) {
        RunSnapshot snapshot = snapshot(runId);
        RunPhase phase = snapshot.run().phase();
        if (phase != RunPhase.SHOP) {
            throw new ApiProblem(ErrorCode.WRONG_PHASE, "run " + runId + " is in phase " + phase + ", not SHOP");
        }
        return snapshot;
    }
    public void save(RunSnapshot snapshot) {
        runs.save(snapshot);
    }

    public RunSnapshot snapshot(RunId runId) {
        return runs.find(runId).orElseThrow(() -> new ApiProblem(ErrorCode.NOT_FOUND, "run " + runId + " does not exist"));
    }

    public RunInventory inventory(RunSnapshot snapshot) {
        return new RunInventory(catalog, snapshot.inventory());
    }
}
