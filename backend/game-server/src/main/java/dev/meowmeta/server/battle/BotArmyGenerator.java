package dev.meowmeta.server.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.battle.BattleRules;
import dev.meowmeta.engine.battle.BattleSimulator;
import dev.meowmeta.engine.battle.Loadout;
import dev.meowmeta.engine.catalog.Bag;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.engine.catalog.EconomyRule;
import dev.meowmeta.engine.catalog.HeroClass;
import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.catalog.Recipe;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.catalog.Subclass;
import dev.meowmeta.engine.catalog.SubclassCode;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.grid.Backpack;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Placement;
import dev.meowmeta.engine.grid.PlacementResult;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.Layout;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.engine.shop.ShopGoldEffects;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.Run;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunInventory;
import dev.meowmeta.server.run.RunSeed;
import dev.meowmeta.server.run.RunSnapshot;
import dev.meowmeta.server.run.StarterLayout;
import dev.meowmeta.server.shop.ShopOffer;
import dev.meowmeta.server.shop.ShopRoller;
import dev.meowmeta.server.shop.ShopSlot;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.IntStream;
import org.springframework.stereotype.Component;

/** Deterministically simulates 4 Class x 18 Round runs on the real shop, placement, craft, and battle rules to produce 72 seed bot ghosts. */
@Component
class BotArmyGenerator {
    private static final int TOTAL_ROUNDS = 18;
    private static final int MAX_PAID_ROLLS_PER_ROUND = 2;
    private static final int TARGET_OPEN_CELLS = 44;
    private static final long BASE_SEED = 0x5EEDB07A65000001L;
    private static final long CLASS_SEED_STRIDE = 0x9E3779B97F4A7C15L;

    private final GameCatalog catalog;
    private final ShopRoller shopRoller;
    private final PostBattleCraft postBattleCraft;
    private final BotGhostFactory botGhostFactory;
    private final GhostSanityGate sanityGate;
    private final Map<ItemCode, Set<ItemCode>> recipePartners;

    BotArmyGenerator(
            GameCatalog catalog,
            ShopRoller shopRoller,
            PostBattleCraft postBattleCraft,
            BotGhostFactory botGhostFactory,
            GhostSanityGate sanityGate) {
        this.catalog = Objects.requireNonNull(catalog, "catalog");
        this.shopRoller = Objects.requireNonNull(shopRoller, "shopRoller");
        this.postBattleCraft = Objects.requireNonNull(postBattleCraft, "postBattleCraft");
        this.botGhostFactory = Objects.requireNonNull(botGhostFactory, "botGhostFactory");
        this.sanityGate = Objects.requireNonNull(sanityGate, "sanityGate");
        this.recipePartners = buildRecipePartners(catalog.catalog().recipes());
    }

    List<GhostSnapshot> generate(String balanceVersion) {
        Objects.requireNonNull(balanceVersion, "balanceVersion");
        List<GhostSnapshot> generated = new ArrayList<>(ClassCode.values().length * TOTAL_ROUNDS);
        for (ClassCode classCode : ClassCode.values()) {
            generated.addAll(generateClass(balanceVersion, classCode));
        }
        return List.copyOf(generated);
    }

    static String seedKey(String balanceVersion, ClassCode classCode, Round round) {
        return "%s:%s:R%02d".formatted(balanceVersion, classCode.name(), round.value());
    }

    private List<GhostSnapshot> generateClass(String balanceVersion, ClassCode classCode) {
        long classSeed = BASE_SEED + (classCode.ordinal() + 1L) * CLASS_SEED_STRIDE;
        RunSeed runSeed = new RunSeed(classSeed);
        SeededRng decisionRng = new SeededRng(classSeed ^ 0x424F5453454544L);
        IdSequence ids = new IdSequence(classCode.ordinal());
        Rules rules = catalog.catalog().rules();
        EconomyRule economy = rules.economy();
        BattleRules battleRules = BattleRules.of(catalog.catalog());
        HeroClass heroClass = catalog.heroClass(classCode);

        RunInventory inventory = starterInventory(heroClass, ids);
        int gold = economy.baseGold(1) + ShopGoldEffects.shopStart(inventory.loadout(classCode, Round.FIRST));
        int trophies = 0;
        int winStreak = 0;
        int lossStreak = 0;
        Optional<SubclassCode> pickedSubclass = Optional.empty();
        List<GhostSnapshot> ghosts = new ArrayList<>(TOTAL_ROUNDS);

        for (int roundNumber = 1; roundNumber <= TOTAL_ROUNDS; roundNumber++) {
            Round round = new Round(roundNumber);

            if (roundNumber == rules.subclassPickRound() && pickedSubclass.isEmpty()) {
                Subclass chosen = chooseSubclass(classCode, decisionRng);
                pickedSubclass = Optional.of(chosen.code());
                inventory = inventory.withRelic(chosen.relic(), heroClass.starterBag(), ids.get());
                inventory = placeStoredItems(inventory);
            }

            ShopSession session = shopRound(classCode, round, runSeed, inventory, gold, economy, ids);
            inventory = session.inventory();
            gold = session.gold();

            Loadout preShopEnd = inventory.loadout(classCode, round).withGoldHeld(gold);
            gold += ShopGoldEffects.shopEnd(preShopEnd);

            List<OwnedPiece> gridPieces = inventory.pieces().stream()
                    .filter(piece -> piece.location() instanceof OwnedPiece.Location.Grid)
                    .toList();
            GhostSnapshot ghost = GhostSnapshot.seedBot(
                    seedKey(balanceVersion, classCode, round),
                    balanceVersion,
                    classCode,
                    round,
                    trophies,
                    gold,
                    gridPieces);

            if (!sanityGate.accepts(ghost)) {
                throw new IllegalStateException("generated seed bot failed sanity gate: " + ghost.seedKey().orElse("?"));
            }

            Loadout botLoadout = inventory.loadout(classCode, round).withGoldHeld(gold);
            long battleSeed = runSeed.subSeed(RunSeed.Domain.BATTLE, round, 0);
            Loadout sparring = botGhostFactory.bot(round, Optional.empty(), battleSeed).loadout();
            BattleEnded ended = simulateAndVerify(battleRules, battleSeed, botLoadout, sparring, ghost.seedKey().orElse("?"));
            ghosts.add(ghost);

            BattleOutcome outcome = BattleOutcome.forLeftSide(ended.winner());
            trophies = Math.min(TOTAL_ROUNDS, trophies + outcome.trophiesWon());
            if (outcome == BattleOutcome.WIN) {
                winStreak++;
                lossStreak = 0;
            } else {
                lossStreak++;
                winStreak = 0;
            }

            if (roundNumber < TOTAL_ROUNDS) {
                inventory = craftAfterBattle(classCode, round, runSeed, inventory, ids);
                int streak = Math.max(winStreak, lossStreak);
                int nextRound = roundNumber + 1;
                int interest = economy.interestGold(classCode, gold);
                int streakBonus = economy.streakGold(streak);
                Loadout nextLoadout = inventory.loadout(classCode, new Round(nextRound));
                gold += economy.baseGold(nextRound) + interest + streakBonus + ShopGoldEffects.shopStart(nextLoadout);
            }
        }
        return ghosts;
    }

    private RunInventory starterInventory(HeroClass heroClass, Supplier<InstanceId> ids) {
        StarterLayout.Starter starter = StarterLayout.of(catalog, heroClass, ids);
        List<OwnedPiece> pieces = new ArrayList<>();
        starter.bags().forEach(bag -> pieces.add(new OwnedPiece(
                bag.id(),
                OwnedPiece.Kind.BAG,
                bag.bag().code(),
                new OwnedPiece.Location.Grid(bag.anchor(), bag.rotation()))));
        starter.items().forEach(item -> pieces.add(new OwnedPiece(
                item.id(),
                OwnedPiece.Kind.ITEM,
                item.code(),
                new OwnedPiece.Location.Grid(item.anchor(), item.rotation()))));
        return new RunInventory(catalog, pieces);
    }

    private Subclass chooseSubclass(ClassCode classCode, SeededRng rng) {
        List<Subclass> options = catalog.catalog().subclasses().stream()
                .filter(subclass -> subclass.classCode() == classCode)
                .toList();
        return options.get(rng.below(options.size()));
    }

    private ShopSession shopRound(
            ClassCode classCode,
            Round round,
            RunSeed runSeed,
            RunInventory startingInventory,
            int startingGold,
            EconomyRule economy,
            IdSequence ids) {
        RunInventory inventory = placeStoredItems(startingInventory);
        int gold = startingGold;
        Loadout current = inventory.loadout(classCode, round);
        List<ShopSlot> slots = new ArrayList<>(shopRoller.open(classCode, round, runSeed, ShopGoldEffects.onSaleBonus(current)));
        int paidRolls = 0;
        int seedIndex = 0;

        while (true) {
            boolean boughtAny = true;
            while (boughtAny) {
                boughtAny = false;
                Optional<PurchasePlan> best = chooseBestPurchase(classCode, inventory, gold, slots);
                if (best.isPresent()) {
                    PurchasePlan plan = best.get();
                    if (plan.replacedItem().isPresent()) {
                        OwnedPiece sold = plan.replacedItem().get();
                        int refund = catalog.item(sold.code()).orElseThrow().price() / 2;
                        inventory = inventory.remove(sold);
                        gold += refund;
                    }
                    gold -= plan.offer().price();
                    OwnedPiece piece = new OwnedPiece(
                            ids.get(),
                            plan.kind(),
                            plan.offer().itemCode(),
                            new OwnedPiece.Location.Storage());
                    inventory = switch (plan.kind()) {
                        case BAG -> placeStoredItems(inventory.placeBag(piece, plan.anchor(), plan.rotation()));
                        case ITEM -> inventory.placeItem(piece, plan.anchor(), plan.rotation());
                    };
                    slots.set(plan.slotIndex(), ShopSlot.bought(plan.slotIndex()));
                    boughtAny = true;
                }
            }

            if (paidRolls >= MAX_PAID_ROLLS_PER_ROUND) {
                break;
            }
            int rollCost = economy.rollCost(paidRolls);
            if (gold < rollCost + 3) {
                break;
            }
            gold -= rollCost;
            paidRolls++;
            seedIndex++;
            slots = new ArrayList<>(shopRoller.roll(
                    classCode,
                    round,
                    runSeed,
                    seedIndex,
                    slots,
                    ShopGoldEffects.onSaleBonus(inventory.loadout(classCode, round))));
        }
        return new ShopSession(inventory, gold);
    }

    private Optional<PurchasePlan> chooseBestPurchase(ClassCode classCode, RunInventory inventory, int gold, List<ShopSlot> slots) {
        Layout layout = inventory.layout();
        int openCells = layout.backpack().openCells().size();
        PurchasePlan best = null;

        for (int index = 0; index < slots.size(); index++) {
            Optional<ShopOffer> maybeOffer = slots.get(index).offer();
            if (maybeOffer.isEmpty()) {
                continue;
            }
            ShopOffer offer = maybeOffer.get();
            Optional<Bag> maybeBag = catalog.bag(offer.itemCode());
            if (maybeBag.isPresent()) {
                if (offer.price() > gold || openCells >= TARGET_OPEN_CELLS) {
                    continue;
                }
                Optional<GridFit> fit = findBestBagFit(layout.backpack(), maybeBag.get());
                if (fit.isPresent()) {
                    int score = 250 + maybeBag.get().cells().cells().size() * 25 + fit.get().score() + (offer.onSale() ? 20 : 0);
                    PurchasePlan plan = new PurchasePlan(index, offer, OwnedPiece.Kind.BAG, fit.get().anchor(), fit.get().rotation(),
                            Optional.empty(), score);
                    if (best == null || plan.score() > best.score()) {
                        best = plan;
                    }
                }
                continue;
            }

            Item item = catalog.item(offer.itemCode()).orElseThrow();
            if (offer.price() <= gold) {
                Optional<GridFit> fit = findBestItemFit(layout, item, classCode, offer.onSale());
                if (fit.isPresent()) {
                    PurchasePlan plan = new PurchasePlan(index, offer, OwnedPiece.Kind.ITEM, fit.get().anchor(), fit.get().rotation(),
                            Optional.empty(), fit.get().score());
                    if (best == null || plan.score() > best.score()) {
                        best = plan;
                    }
                    continue;
                }
            }

            Optional<PurchasePlan> upgrade = findUpgradePurchase(index, offer, item, classCode, inventory, gold);
            if (upgrade.isPresent() && (best == null || upgrade.get().score() > best.score())) {
                best = upgrade.get();
            }
        }
        return Optional.ofNullable(best);
    }

    private Optional<PurchasePlan> findUpgradePurchase(
            int slotIndex,
            ShopOffer offer,
            Item incoming,
            ClassCode classCode,
            RunInventory inventory,
            int gold) {
        if (inventory.gridItems().size() < GhostSanityGate.MIN_GRID_ITEMS) {
            return Optional.empty();
        }
        PurchasePlan best = null;
        for (OwnedPiece piece : inventory.pieces()) {
            if (piece.kind() != OwnedPiece.Kind.ITEM || !(piece.location() instanceof OwnedPiece.Location.Grid)) {
                continue;
            }
            Item existing = catalog.item(piece.code()).orElseThrow();
            if (existing.price() == 0 || existing.price() + 2 > incoming.price()) {
                continue;
            }
            int refund = existing.price() / 2;
            if (gold + refund < offer.price()) {
                continue;
            }
            RunInventory withoutPiece = inventory.remove(piece);
            Optional<GridFit> fit = findBestItemFit(withoutPiece.layout(), incoming, classCode, offer.onSale());
            if (fit.isPresent()) {
                int gainScore = fit.get().score() - existing.price() * 12;
                if (gainScore > 0 && (best == null || gainScore > best.score())) {
                    best = new PurchasePlan(slotIndex, offer, OwnedPiece.Kind.ITEM, fit.get().anchor(), fit.get().rotation(),
                            Optional.of(piece), gainScore);
                }
            }
        }
        return Optional.ofNullable(best);
    }

    private Optional<GridFit> findBestBagFit(Backpack backpack, Bag bag) {
        Set<Cell> open = new HashSet<>(backpack.openCells());
        GridFit best = null;
        for (Rotation rotation : Rotation.values()) {
            for (int y = 0; y < EngineLimits.GRID_ROWS; y++) {
                for (int x = 0; x < EngineLimits.GRID_COLUMNS; x++) {
                    Cell anchor = new Cell(x, y);
                    Placement placement = new Placement(bag.cells(), rotation, anchor);
                    if (backpack.placeBag(placement) instanceof PlacementResult.Placed) {
                        int adjacency = 0;
                        for (Cell cell : placement.cells()) {
                            for (Cell neighbour : cell.orthogonalNeighbours()) {
                                if (open.contains(neighbour)) {
                                    adjacency++;
                                }
                            }
                        }
                        if (best == null || adjacency > best.score()) {
                            best = new GridFit(anchor, rotation, adjacency);
                        }
                    }
                }
            }
        }
        return Optional.ofNullable(best);
    }

    private Optional<GridFit> findBestItemFit(Layout layout, Item item, ClassCode classCode, boolean onSale) {
        Set<ItemCode> partners = recipePartners.getOrDefault(item.code(), Set.of());
        int baseScore = item.price() * 10
                + (item.classPool().name().equals(classCode.name()) ? 15 : 0)
                + (onSale ? 8 : 0);
        GridFit best = null;
        for (Rotation rotation : Rotation.values()) {
            for (int y = 0; y < EngineLimits.GRID_ROWS; y++) {
                for (int x = 0; x < EngineLimits.GRID_COLUMNS; x++) {
                    Cell anchor = new Cell(x, y);
                    Placement placement = new Placement(item.cells(), rotation, anchor);
                    if (!layout.fits(placement)) {
                        continue;
                    }
                    int score = baseScore + placementAffinity(layout, placement, partners);
                    if (best == null || score > best.score()) {
                        best = new GridFit(anchor, rotation, score);
                    }
                }
            }
        }
        return Optional.ofNullable(best);
    }

    private int placementAffinity(Layout layout, Placement placement, Set<ItemCode> partners) {
        int score = 0;
        Set<InstanceId> seenNeighbours = new HashSet<>();
        for (Cell cell : placement.cells()) {
            for (Cell neighbourCell : cell.orthogonalNeighbours()) {
                Optional<PlacedItem> neighbour = layout.occupant(neighbourCell);
                if (neighbour.isPresent() && seenNeighbours.add(neighbour.get().id())) {
                    score += 5;
                    if (partners.contains(neighbour.get().code())) {
                        score += 1_000;
                    }
                }
            }
        }
        return score;
    }

    private RunInventory placeStoredItems(RunInventory inventory) {
        RunInventory current = inventory;
        for (OwnedPiece piece : inventory.pieces()) {
            if (piece.kind() != OwnedPiece.Kind.ITEM || !(piece.location() instanceof OwnedPiece.Location.Storage)) {
                continue;
            }
            Item item = catalog.item(piece.code()).orElseThrow();
            Optional<GridFit> fit = findBestItemFit(current.layout(), item, ClassCode.CHAOS, false);
            if (fit.isPresent()) {
                current = current.placeItem(piece, fit.get().anchor(), fit.get().rotation());
            }
        }
        return current;
    }

    private RunInventory craftAfterBattle(
            ClassCode classCode,
            Round round,
            RunSeed runSeed,
            RunInventory inventory,
            IdSequence ids) {
        Set<InstanceId> knownIds = new HashSet<>();
        inventory.pieces().forEach(piece -> knownIds.add(piece.id()));
        Run placeholderRun = Run.start(
                new RunId(new UUID(classCode.ordinal() + 1L, round.value())),
                runSeed,
                classCode,
                catalog.catalog().rules().economy());
        List<ShopSlot> emptyShop = IntStream.range(0, ShopRoller.SLOT_COUNT).mapToObj(ShopSlot::bought).toList();
        RunSnapshot snapshot = new RunSnapshot(placeholderRun, inventory.pieces(), emptyShop, Set.of());
        PostBattleCraft.Crafted crafted = postBattleCraft.craft(snapshot);
        List<OwnedPiece> normalized = new ArrayList<>(crafted.snapshot().inventory().size());
        for (OwnedPiece piece : crafted.snapshot().inventory()) {
            if (knownIds.contains(piece.id())) {
                normalized.add(piece);
            } else {
                normalized.add(new OwnedPiece(ids.get(), piece.kind(), piece.code(), piece.location()));
            }
        }
        return new RunInventory(catalog, normalized);
    }

    private static BattleEnded simulateAndVerify(
            BattleRules battleRules,
            long battleSeed,
            Loadout botLoadout,
            Loadout sparring,
            String seedKey) {
        List<BattleEvent> events = BattleSimulator.simulate(battleRules, battleSeed, botLoadout, sparring);
        if (!(events.getLast() instanceof BattleEnded ended)) {
            throw new IllegalStateException("seed bot battle ended without BattleEnded: " + seedKey);
        }
        if (ended.totalTicks().value() > EngineLimits.MAX_TICKS) {
            throw new IllegalStateException("seed bot battle exceeded MAX_TICKS: " + seedKey + " (" + ended.totalTicks().value() + ")");
        }
        return ended;
    }

    private static Map<ItemCode, Set<ItemCode>> buildRecipePartners(List<Recipe> recipes) {
        Map<ItemCode, Set<ItemCode>> partners = new HashMap<>();
        for (Recipe recipe : recipes) {
            partners.computeIfAbsent(recipe.primary(), ignored -> new HashSet<>()).add(recipe.secondary());
            partners.computeIfAbsent(recipe.secondary(), ignored -> new HashSet<>()).add(recipe.primary());
        }
        return partners;
    }

    private record ShopSession(RunInventory inventory, int gold) {
    }

    private record GridFit(Cell anchor, Rotation rotation, int score) {
    }

    private record PurchasePlan(
            int slotIndex,
            ShopOffer offer,
            OwnedPiece.Kind kind,
            Cell anchor,
            Rotation rotation,
            Optional<OwnedPiece> replacedItem,
            int score) {
    }

    private static final class IdSequence implements Supplier<InstanceId> {
        private final int classOrdinal;
        private int next = 1;

        private IdSequence(int classOrdinal) {
            this.classOrdinal = classOrdinal;
        }

        @Override
        public InstanceId get() {
            return new InstanceId("b%d%07x".formatted(classOrdinal, next++));
        }
    }
}
