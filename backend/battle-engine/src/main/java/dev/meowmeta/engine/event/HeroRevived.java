package dev.meowmeta.engine.event;
import dev.meowmeta.engine.layout.InstanceId;
public record HeroRevived(Tick tick, Side side, InstanceId sourceItemId, Hp restoredHp) implements BattleEvent {
    public HeroRevived {
        if (restoredHp.value() < 1) {
            throw new IllegalArgumentException("a revived hero has at least 1 HP: " + restoredHp);
        }
    }
}
