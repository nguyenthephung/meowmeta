package dev.meowmeta.engine.event;


public record FatigueTicked(Tick tick, int leftDamage, int rightDamage) implements BattleEvent {
    public FatigueTicked {
        if (leftDamage < 0 || rightDamage < 0) {
            throw new IllegalArgumentException("Fatigue damage must be non-negative");
        }
    }
}
