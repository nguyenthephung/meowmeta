package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleStarted;
import dev.meowmeta.engine.event.BattleWinner;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.GridSnapshot;
import dev.meowmeta.engine.event.HeroInit;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.OutOfStamina;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.layout.StarMatrix;
import dev.meowmeta.engine.layout.StarSolver;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.engine.summary.CombatStatsSummary;
import dev.meowmeta.engine.summary.ItemCombatStats;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Runs one deterministic battle in the GDD 6.1 tick order (D1) and returns its events, ending with {@link BattleEnded}. */
public final class BattleSimulator {
    private static final int FATIGUE_INTERVAL_TICKS = 10;

    private final SeededRng rng;
    private final long seed;
    private final Map<Side, Loadout> loadouts = new EnumMap<>(Side.class);
    private final Map<Side, HeroState> heroes = new EnumMap<>(Side.class);
    private final Map<Side, List<CooldownItem>> cooldownItems = new EnumMap<>(Side.class);
    private final List<BattleEvent> events = new ArrayList<>();

    private BattleSimulator(long seed, Loadout left, Loadout right) {
        this.seed = seed;
        this.rng = new SeededRng(seed);
        loadouts.put(Side.LEFT, left);
        loadouts.put(Side.RIGHT, right);
        for (Side side : Side.values()) {
            heroes.put(side, new HeroState(loadouts.get(side).maxHp()));
            cooldownItems.put(side, cooldownItemsOf(loadouts.get(side)));
        }
    }

    public static List<BattleEvent> simulate(long seed, Loadout left, Loadout right) {
        return new BattleSimulator(seed, left, right).run();
    }

    private List<BattleEvent> run() {
        Side firstSide = Side.fromCoinToss(rng.next());
        events.add(new BattleStarted(seed, firstSide, heroInit(Side.LEFT), heroInit(Side.RIGHT), grid(Side.LEFT), grid(Side.RIGHT)));
        Tick tick = Tick.START;
        Optional<BattleWinner> winner = Optional.empty();
        while (winner.isEmpty()) {
            tick = tick.next();
            regenerateStamina();
            advanceCooldowns();
            triggerReadyItems(tick, firstSide);
            tickStatuses(tick, firstSide);
            applyFatigue(tick);
            winner = endCheck(tick);
        }
        events.add(new BattleEnded(tick, winner.orElseThrow(), summary()));
        return List.copyOf(events);
    }

    private void regenerateStamina() {
        heroes.values().forEach(HeroState::regenerateStamina);
    }

    private void advanceCooldowns() {
        for (Side side : Side.values()) {
            Permille speed = Speed.of(heroes.get(side).statuses());
            cooldownItems.get(side).forEach(item -> item.advance(speed));
        }
    }

    private void triggerReadyItems(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            for (CooldownItem item : cooldownItems.get(side)) {
                if (item.isReady()) {
                    activate(tick, side, item);
                }
            }
        }
    }

    private void activate(Tick tick, Side side, CooldownItem item) {
        HeroState hero = heroes.get(side);
        InstanceId id = item.item().id();
        if (!hero.canPay(item.staminaCost())) {
            item.backOffForStamina();
            events.add(new OutOfStamina(tick, side, id));
            return;
        }
        hero.pay(item.staminaCost());
        item.fire();
        events.add(new ItemTriggered(tick, side, id, item.item().code(), item.targetsEnemy() ? side.opponent() : side, item.starCount()));
        for (Action action : item.actions()) {
            switch (action) {
                case Action.Damage damage -> strike(tick, side, item, damage);
                case Action.GainStatus gain -> addStatus(tick, side, item, gain.status(), gain.stacks());
                case Action.ApplyStatus apply -> addStatus(tick, side.opponent(), item, apply.status(), apply.stacks());
                default -> {
                }
            }
        }
    }

    private void strike(Tick tick, Side side, CooldownItem item, Action.Damage damage) {
        AttackResolved attack = AttackResolver.resolve(tick, side, item.item(), damage, heroes.get(side), heroes.get(side.opponent()), rng);
        item.recordStrike(attack);
        events.add(attack);
    }

    private void addStatus(Tick tick, Side target, CooldownItem source, StatusType status, int stacks) {
        int newTotal = heroes.get(target).statuses().add(status, stacks);
        if (status == StatusType.BLOCK) {
            source.recordBlockGained(stacks);
        }
        events.add(new StatusChanged(tick, target, status, stacks, newTotal, Optional.of(source.item().id())));
    }

    private void tickStatuses(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            events.addAll(StatusTicker.tick(tick, side, heroes.get(side)));
        }
    }

    private void applyFatigue(Tick tick) {
        int t = tick.value();
        if (t < EngineLimits.FATIGUE_START_TICK || t % FATIGUE_INTERVAL_TICKS != 0) {
            return;
        }
        int amount = (t - (EngineLimits.FATIGUE_START_TICK - FATIGUE_INTERVAL_TICKS)) / FATIGUE_INTERVAL_TICKS;
        int leftDamage = heroes.get(Side.LEFT).takePiercingDamage(amount);
        int rightDamage = heroes.get(Side.RIGHT).takePiercingDamage(amount);
        events.add(new FatigueTicked(tick, leftDamage, rightDamage));
    }

    private Optional<BattleWinner> endCheck(Tick tick) {
        boolean leftDown = heroes.get(Side.LEFT).isDown();
        boolean rightDown = heroes.get(Side.RIGHT).isDown();
        if (leftDown && rightDown) {
            return Optional.of(BattleWinner.DRAW);
        }
        if (leftDown) {
            return Optional.of(BattleWinner.RIGHT);
        }
        if (rightDown) {
            return Optional.of(BattleWinner.LEFT);
        }
        return tick.isLast() ? Optional.of(BattleWinner.DRAW) : Optional.empty();
    }

    private HeroInit heroInit(Side side) {
        Loadout loadout = loadouts.get(side);
        return new HeroInit(loadout.classCode(), loadout.maxHp(), heroes.get(side).milliStamina());
    }

    private GridSnapshot grid(Side side) {
        Loadout loadout = loadouts.get(side);
        return new GridSnapshot(loadout.bags(), loadout.items());
    }

    private CombatStatsSummary summary() {
        return new CombatStatsSummary(itemStats(Side.LEFT), itemStats(Side.RIGHT));
    }

    private List<ItemCombatStats> itemStats(Side side) {
        Map<InstanceId, ItemCombatStats> fired = cooldownItems.get(side).stream()
                .collect(Collectors.toMap(item -> item.item().id(), CooldownItem::stats));
        return loadouts.get(side).items().stream()
                .map(item -> fired.getOrDefault(item.id(), new ItemCombatStats(item.id(), item.code(), 0, 0, 0, 0)))
                .toList();
    }

    private static List<CooldownItem> cooldownItemsOf(Loadout loadout) {
        StarMatrix stars = StarSolver.solve(loadout.layout());
        List<CooldownItem> items = new ArrayList<>();
        for (PlacedItem item : loadout.items()) {
            CooldownItem.of(item, stars.linksFrom(item.id()).size()).ifPresent(items::add);
        }
        return List.copyOf(items);
    }
}
