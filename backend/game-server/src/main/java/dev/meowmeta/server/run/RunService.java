package dev.meowmeta.server.run;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.Subclass;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.api.RunState;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import dev.meowmeta.server.web.ApiProblem;
import dev.meowmeta.server.web.ErrorCode;
import dev.meowmeta.server.web.GuestId;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.UnaryOperator;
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
    public RunState create(ClassCode classCode) {
        return create(classCode, Optional.empty());
    }
    public RunState create(ClassCode classCode, Optional<GuestId> guestId) {
        return begin(Run.start(RunId.random(), new RunSeed(seeds.nextLong()), classCode, catalog.catalog().rules().economy(), guestId));
    }
    public void requireOwner(RunId runId, Optional<GuestId> caller) {
        runs.findGuestId(runId).ifPresent(owner -> {
            if (!caller.equals(Optional.of(owner))) {
                throw new ApiProblem(ErrorCode.FORBIDDEN, "run " + runId + " belongs to a different guest");
            }
        });
    }
    public RunState begin(Run fresh) {
        StarterLayout.Starter starter = StarterLayout.of(catalog, catalog.heroClass(fresh.classCode()), OwnedPiece::newInstanceId);
        List<OwnedPiece> starterPieces = new ArrayList<>();
        starter.bags().forEach(bag -> starterPieces.add(new OwnedPiece(bag.id(), OwnedPiece.Kind.BAG, bag.bag().code(),
                new OwnedPiece.Location.Grid(bag.anchor(), bag.rotation()))));
        starter.items().forEach(item -> starterPieces.add(new OwnedPiece(item.id(), OwnedPiece.Kind.ITEM, item.code(),
                new OwnedPiece.Location.Grid(item.anchor(), item.rotation()))));
        RunInventory inventory = fresh.subclass()
                .map(subclass -> withRelic(new RunInventory(catalog, starterPieces), fresh.classCode(), subclass))
                .orElseGet(() -> new RunInventory(catalog, starterPieces));
        Loadout grid = inventory.loadout(fresh.classCode(), fresh.round());
        Run run = fresh.withGold(fresh.gold() + ShopGoldEffects.shopStart(grid));
        List<ShopSlot> slots = shop.open(run.classCode(), run.round(), run.seed(), ShopGoldEffects.onSaleBonus(grid));
        runs.insert(new RunSnapshot(run, inventory.pieces(), slots, Set.of()));
        return get(run.runId());
    }
    public RunSnapshot openShop(RunSnapshot entering) {
        Run run = entering.run();
        Loadout grid = inventory(entering).loadout(run.classCode(), run.round());
        return entering.with(run.withGold(run.gold() + ShopGoldEffects.shopStart(grid)))
                .withShop(shop.reopen(run.classCode(), run.round(), run.seed(), entering.shop(), ShopGoldEffects.onSaleBonus(grid)));
    }
    public List<Subclass> subclassOffer(ClassCode classCode) {
        return catalog.catalog().subclasses().stream().filter(subclass -> subclass.classCode() == classCode).toList();
    }
    public RunInventory withRelic(RunInventory inventory, ClassCode classCode, SubclassCode picked) {
        Subclass subclass = subclassOffer(classCode).stream()
                .filter(offered -> offered.code().equals(picked))
                .findFirst()
                .orElseThrow(() -> new ApiProblem(ErrorCode.SUBCLASS_NOT_OFFERED, picked + " is not a subclass of " + classCode));
        return inventory.withRelic(subclass.relic(), catalog.heroClass(classCode).starterBag(), OwnedPiece.newInstanceId());
    }
    public RunState get(RunId runId) {
        return mapper.toState(snapshot(runId));
    }
    /** Applies {@code change} to the stored run and returns the new state; the caller holds the run lock and transaction. */
    public RunState mutate(RunId runId, UnaryOperator<RunSnapshot> change) {
        return mutateIn(RunPhase.SHOP, runId, change);
    }
    public RunState mutateIn(RunPhase phase, RunId runId, UnaryOperator<RunSnapshot> change) {
        RunSnapshot changed = change.apply(inPhase(phase, runId));
        runs.save(changed);
        return mapper.toState(changed);
    }
    public RunSnapshot inShopPhase(RunId runId) {
        return inPhase(RunPhase.SHOP, runId);
    }
    private RunSnapshot inPhase(RunPhase expected, RunId runId) {
        RunSnapshot snapshot = snapshot(runId);
        RunPhase phase = snapshot.run().phase();
        if (phase != expected) {
            throw new ApiProblem(ErrorCode.WRONG_PHASE, "run " + runId + " is in phase " + phase + ", not " + expected);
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
