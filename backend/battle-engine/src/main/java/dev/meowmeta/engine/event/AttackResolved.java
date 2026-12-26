package dev.meowmeta.engine.event;
import dev.meowmeta.engine.layout.InstanceId;
public record AttackResolved(
        Tick tick,
        Side side,
        InstanceId itemInstanceId,
        int rawDamage,
        boolean isCrit,
        boolean isMissed,
        boolean divineShieldBroken,
        int blockAbsorbed,
        int hpLost,
        int vampirismHealed,
        int thornsReflected,
        int thornsBlockAbsorbed,
        int thornsHpLost) implements BattleEvent {
    public AttackResolved {
        if (rawDamage < 0 || blockAbsorbed < 0 || hpLost < 0 || vampirismHealed < 0 || thornsReflected < 0 || thornsBlockAbsorbed < 0
                || thornsHpLost < 0) {
            throw new IllegalArgumentException("AttackResolved amounts must be non-negative");
        }
        if (isMissed && (isCrit || rawDamage != 0)) {
            throw new IllegalArgumentException("a missed attack has rawDamage 0 and no crit (N1)");
        }
        if (thornsBlockAbsorbed + thornsHpLost > thornsReflected) {
            throw new IllegalArgumentException("the attacker cannot lose more to THORNS than thornsReflected " + thornsReflected);
        }
    }
}
