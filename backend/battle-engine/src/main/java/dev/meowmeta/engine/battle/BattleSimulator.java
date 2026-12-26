package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.Rules;
import dev.meowmeta.engine.event.BattleEnded;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.BattleStarted;
import dev.meowmeta.engine.event.BattleWinner;
import dev.meowmeta.engine.event.FatigueTicked;
import dev.meowmeta.engine.event.GridSnapshot;
import dev.meowmeta.engine.event.HeroFinalState;
import dev.meowmeta.engine.event.HeroInit;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.FoodCombo;
import dev.meowmeta.engine.rng.SeededRng;
import dev.meowmeta.engine.summary.CombatStatsSummary;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Runs one deterministic battle in the GDD 6.1 tick order (D1) with the GDD 6.3 effect DSL and returns its events, ending with {@link BattleEnded}. */
public final class BattleSimulator {
    private static final int FATIGUE_INTERVAL_TICKS = 10;
    private final SeededRng rng;
    private final long seed;
    private final Map<Side, Loadout> loadouts = new EnumMap<>(Side.class);
    private final Map<Side, SideRuntime> sides = new EnumMap<>(Side.class);
    private final List<BattleEvent> events = new ArrayList<>();
    private final TriggerDispatcher dispatcher;

    private BattleSimulator(Rules rules, long seed, Loadout left, Loadout right) {
        this.seed = seed;
        this.rng = new SeededRng(seed);
        FoodCombo foodCombo = new FoodCombo(rules.foodCombo());
        loadouts.put(Side.LEFT, left);
        loadouts.put(Side.RIGHT, right);
        for (Side side : Side.values()) {
            sides.put(side, SideRuntime.of(side, loadouts.get(side), foodCombo));
        }
        this.dispatcher = new TriggerDispatcher(sides, rng, events);
    }

    public static List<BattleEvent> simulate(Rules rules, long seed, Loadout left, Loadout right) {
        return new BattleSimulator(rules, seed, left, right).run();
    }

    private List<BattleEvent> run() {
        Side firstSide = Side.fromCoinToss(rng.next());
        events.add(new BattleStarted(seed, firstSide, heroInit(Side.LEFT), heroInit(Side.RIGHT), grid(Side.LEFT), grid(Side.RIGHT)));
        dispatcher.battleStart(firstSide);
        Tick tick = Tick.START;
        Optional<BattleWinner> winner = Optional.empty();
        while (winner.isEmpty()) {
            tick = tick.next();
            regenerateStamina();
            advanceCooldowns();
            dispatcher.triggerReadySources(tick, firstSide);
            tickStatuses(tick, firstSide);
            applyFatigue(tick);
            winner = endCheck(tick);
        }
        events.add(new BattleEnded(tick, winner.orElseThrow(), finalState(Side.LEFT), finalState(Side.RIGHT), summary()));
        return List.copyOf(events);
    }

    private void regenerateStamina() {
        sides.values().forEach(side -> side.hero().regenerateStamina());
    }

    private void advanceCooldowns() {
        for (SideRuntime side : sides.values()) {
            Permille heroSpeed = Speed.of(side.hero().statuses());
            side.cooldownItems().forEach(item -> item.advance(heroSpeed));
        }
    }

    private void tickStatuses(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            StatusTicker.tick(tick, side, sides.get(side).hero(), events, () -> dispatcher.blockDepleted(tick, side));
        }
    }

    private void applyFatigue(Tick tick) {
        int t = tick.value();
        if (t < EngineLimits.FATIGUE_START_TICK || t % FATIGUE_INTERVAL_TICKS != 0) {
            return;
        }
        int amount = (t - (EngineLimits.FATIGUE_START_TICK - FATIGUE_INTERVAL_TICKS)) / FATIGUE_INTERVAL_TICKS;
        int leftDamage = sides.get(Side.LEFT).hero().takePiercingDamage(amount);
        int rightDamage = sides.get(Side.RIGHT).hero().takePiercingDamage(amount);
        events.add(new FatigueTicked(tick, leftDamage, rightDamage));
    }

    private Optional<BattleWinner> endCheck(Tick tick) {
        boolean leftDown = sides.get(Side.LEFT).hero().isDown();
        boolean rightDown = sides.get(Side.RIGHT).hero().isDown();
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
        return new HeroInit(loadout.classCode(), loadout.maxHp(), sides.get(side).hero().milliStamina());
    }

    private GridSnapshot grid(Side side) {
        Loadout loadout = loadouts.get(side);
        return new GridSnapshot(loadout.bags(), loadout.items());
    }

    private HeroFinalState finalState(Side side) {
        return sides.get(side).hero().finalState();
    }
    private CombatStatsSummary summary() {
        return new CombatStatsSummary(sides.get(Side.LEFT).combatStats(), sides.get(Side.RIGHT).combatStats());
    }
}
