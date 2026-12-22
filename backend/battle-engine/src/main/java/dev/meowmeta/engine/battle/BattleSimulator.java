package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Permille;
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
import java.util.function.Function;
import java.util.stream.Collectors;

/** Runs one deterministic battle in the GDD 6.1 tick order (D1) and returns its events, ending with {@link BattleEnded}. */
public final class BattleSimulator {
    private static final Permille BASE_HIT_CHANCE = new Permille(1_000);
    private static final int FATIGUE_INTERVAL_TICKS = 10;

    private final SeededRng rng;
    private final long seed;
    private final Map<Side, Loadout> loadouts = new EnumMap<>(Side.class);
    private final Map<Side, HeroState> heroes = new EnumMap<>(Side.class);
    private final Map<Side, List<CooldownAttacker>> attackers = new EnumMap<>(Side.class);
    private final List<BattleEvent> events = new ArrayList<>();

    private BattleSimulator(long seed, Loadout left, Loadout right) {
        this.seed = seed;
        this.rng = new SeededRng(seed);
        loadouts.put(Side.LEFT, left);
        loadouts.put(Side.RIGHT, right);
        for (Side side : Side.values()) {
            heroes.put(side, new HeroState(loadouts.get(side).maxHp()));
            attackers.put(side, attackersOf(loadouts.get(side)));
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
            applyFatigue(tick);
            winner = endCheck(tick);
        }
        events.add(new BattleEnded(tick, winner.orElseThrow(), summary()));
        return List.copyOf(events);
    }

    private void regenerateStamina() {
        heroes.values().forEach(hero -> hero.regenerateStamina(Speed.NEUTRAL));
    }

    private void advanceCooldowns() {
        attackers.values().forEach(items -> items.forEach(item -> item.advance(Speed.NEUTRAL)));
    }

    private void triggerReadyItems(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            for (CooldownAttacker item : attackers.get(side)) {
                if (item.isReady()) {
                    activate(tick, side, item);
                }
            }
        }
    }

    private void activate(Tick tick, Side side, CooldownAttacker item) {
        HeroState hero = heroes.get(side);
        InstanceId id = item.item().id();
        if (!hero.canPay(item.staminaCost())) {
            item.backOffForStamina();
            events.add(new OutOfStamina(tick, side, id));
            return;
        }
        hero.pay(item.staminaCost());
        item.fire();
        Side target = side.opponent();
        events.add(new ItemTriggered(tick, side, id, item.item().code(), target, item.starCount()));
        AttackRoll roll = AttackResolver.roll(item.damage(), BASE_HIT_CHANCE, item.critChance(), rng);
        HeroState.DamageTaken taken = heroes.get(target).takeDamage(roll.dealtDamage());
        item.recordDamage(taken.hpLost());
        events.add(new AttackResolved(tick, side, id, roll.rawDamage(), roll.isCrit(), roll instanceof AttackRoll.Miss,
                false, taken.blockAbsorbed(), taken.hpLost(), 0, 0));
    }

    private void applyFatigue(Tick tick) {
        int t = tick.value();
        if (t < EngineLimits.FATIGUE_START_TICK || t % FATIGUE_INTERVAL_TICKS != 0) {
            return;
        }
        int amount = (t - (EngineLimits.FATIGUE_START_TICK - FATIGUE_INTERVAL_TICKS)) / FATIGUE_INTERVAL_TICKS;
        int leftDamage = heroes.get(Side.LEFT).takeFatigue(amount);
        int rightDamage = heroes.get(Side.RIGHT).takeFatigue(amount);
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
        Map<InstanceId, CooldownAttacker> runtimes = attackers.get(side).stream()
                .collect(Collectors.toMap(runtime -> runtime.item().id(), Function.identity()));
        return loadouts.get(side).items().stream()
                .map(item -> Optional.ofNullable(runtimes.get(item.id()))
                        .map(runtime -> new ItemCombatStats(item.id(), item.code(), runtime.triggers(), runtime.damageDealt(), 0, 0))
                        .orElseGet(() -> new ItemCombatStats(item.id(), item.code(), 0, 0, 0, 0)))
                .toList();
    }

    private static List<CooldownAttacker> attackersOf(Loadout loadout) {
        StarMatrix stars = StarSolver.solve(loadout.layout());
        List<CooldownAttacker> runtimes = new ArrayList<>();
        for (PlacedItem item : loadout.items()) {
            CooldownAttacker.attacker(item, stars.linksFrom(item.id()).size()).ifPresent(runtimes::add);
        }
        return List.copyOf(runtimes);
    }
}
