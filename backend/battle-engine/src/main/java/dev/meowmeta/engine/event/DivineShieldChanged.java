package dev.meowmeta.engine.event;
public record DivineShieldChanged(Tick tick, Side side, int delta, int newTotal) implements BattleEvent {
    public DivineShieldChanged {
        if (delta == 0) {
            throw new IllegalArgumentException("DivineShieldChanged delta must not be 0");
        }
        if (newTotal < 0) {
            throw new IllegalArgumentException("DivineShieldChanged newTotal must be non-negative: " + newTotal);
        }
    }
}
