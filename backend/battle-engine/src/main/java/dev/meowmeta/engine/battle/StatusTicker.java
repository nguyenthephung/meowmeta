package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;

final class StatusTicker {
    private static final int BURN_PERIOD_TICKS = 15;
    private static final int POISON_PERIOD_TICKS = 20;
    private static final int REGEN_PERIOD_TICKS = 20;
    private static final int BURN_DECAY = 1;

    private StatusTicker() {
    }

    /** {@code retimed} is the enemy's {@code ENEMY_STATUS_TICK_INTERVAL} for a status, replacing its GDD 4 period. */
    static void tick(Tick tick, Side side, HeroState hero, Function<StatusType, Optional<Millis>> retimed, List<BattleEvent> events,
            Runnable onBlockEmptied, Runnable onHpLowered) {
        for (PeriodicStatus status : PeriodicStatus.values()) {
            int stacks = hero.statuses().stacks(status.statusType());
            int period = retimed.apply(status.statusType()).map(interval -> interval.value() / EngineLimits.TICK_MS).orElse(periodTicks(status));
            if (stacks > 0 && tick.value() % period == 0) {
                switch (status) {
                    case BURN -> burn(tick, side, hero, stacks, events, onBlockEmptied, onHpLowered);
                    case POISON -> poison(tick, side, hero, stacks, events, onHpLowered);
                    case REGEN -> regen(tick, side, hero, stacks, events);
                }
            }
        }
    }

    private static void burn(Tick tick, Side side, HeroState hero, int stacks, List<BattleEvent> events, Runnable onBlockEmptied, Runnable onHpLowered) {
        HeroState.DamageTaken taken = hero.takeDamage(stacks);
        events.add(new StatusTicked(tick, side, PeriodicStatus.BURN, stacks, taken.blockAbsorbed(), taken.hpLost(), 0));
        hero.statuses().remove(StatusType.BURN, BURN_DECAY);
        events.add(new StatusChanged(tick, side, StatusType.BURN, -BURN_DECAY, hero.statuses().stacks(StatusType.BURN), Optional.empty()));
        if (taken.blockDepleted()) {
            onBlockEmptied.run();
        }
        if (taken.hpLost() > 0) {
            onHpLowered.run();
        }
    }

    private static void poison(Tick tick, Side side, HeroState hero, int stacks, List<BattleEvent> events, Runnable onHpLowered) {
        int hpLost = hero.takePiercingDamage(stacks);
        events.add(new StatusTicked(tick, side, PeriodicStatus.POISON, stacks, 0, hpLost, 0));
        if (hpLost > 0) {
            onHpLowered.run();
        }
    }

    private static void regen(Tick tick, Side side, HeroState hero, int stacks, List<BattleEvent> events) {
        if (!hero.isDown()) {
            events.add(new StatusTicked(tick, side, PeriodicStatus.REGEN, stacks, 0, 0, hero.heal(stacks)));
        }
    }

    private static int periodTicks(PeriodicStatus status) {
        return switch (status) {
            case BURN -> BURN_PERIOD_TICKS;
            case POISON -> POISON_PERIOD_TICKS;
            case REGEN -> REGEN_PERIOD_TICKS;
        };
    }
}
