package dev.meowmeta.engine.event;

public record StatusTicked(Tick tick, Side side, PeriodicStatus statusType, int amount, int blockAbsorbed, int hpLost, int hpHealed)
        implements BattleEvent {
    public StatusTicked {
        if (amount < 0 || blockAbsorbed < 0 || hpLost < 0 || hpHealed < 0) {
            throw new IllegalArgumentException("StatusTicked amounts must be non-negative");
        }
    }
}
