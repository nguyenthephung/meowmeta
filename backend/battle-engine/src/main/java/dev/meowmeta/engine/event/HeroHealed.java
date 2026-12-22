package dev.meowmeta.engine.event;

import dev.meowmeta.engine.layout.InstanceId;

public record HeroHealed(Tick tick, Side side, InstanceId sourceItemId, int amount, int hpHealed) implements BattleEvent {
    public HeroHealed {
        if (amount < 0 || hpHealed < 0) {
            throw new IllegalArgumentException("HeroHealed amounts must be non-negative");
        }
        if (hpHealed > amount) {
            throw new IllegalArgumentException("HeroHealed hpHealed " + hpHealed + " exceeds the action amount " + amount);
        }
    }
}
