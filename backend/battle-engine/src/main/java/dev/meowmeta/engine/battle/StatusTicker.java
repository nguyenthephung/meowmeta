package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.PeriodicStatus;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.StatusTicked;
import dev.meowmeta.engine.event.Tick;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

final class StatusTicker {
    private static final int BURN_PERIOD_TICKS = 15;
    private static final int POISON_PERIOD_TICKS = 20;
    private static final int REGEN_PERIOD_TICKS = 20;
    private static final int BURN_DECAY = 1;

    private StatusTicker() {
    }

    static List<BattleEvent> tick(Tick tick, Side side, HeroState hero) {
        List<BattleEvent> events = new ArrayList<>();
        for (PeriodicStatus status : PeriodicStatus.values()) {
            int stacks = hero.statuses().stacks(status.statusType());
            if (stacks > 0 && tick.value() % periodTicks(status) == 0) {
                switch (status) {
                    case BURN -> burn(tick, side, hero, stacks, events);
                    case POISON -> events.add(new StatusTicked(tick, side, status, stacks, 0, hero.takePiercingDamage(stacks), 0));
                    case REGEN -> regen(tick, side, hero, stacks, events);
                }
            }
        }
        return events;
    }

    private static void burn(Tick tick, Side side, HeroState hero, int stacks, List<BattleEvent> events) {
        HeroState.DamageTaken taken = hero.takeDamage(stacks);
        events.add(new StatusTicked(tick, side, PeriodicStatus.BURN, stacks, taken.blockAbsorbed(), taken.hpLost(), 0));
        hero.statuses().remove(StatusType.BURN, BURN_DECAY);
        events.add(new StatusChanged(tick, side, StatusType.BURN, -BURN_DECAY, hero.statuses().stacks(StatusType.BURN), Optional.empty()));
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
