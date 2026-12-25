package dev.meowmeta.engine.catalog;

import java.util.List;
import java.util.Optional;

public record Effect(Trigger trigger, List<Condition> conditions, Optional<Tag> starTag, List<Action> actions) {
    public Effect {
        conditions = List.copyOf(conditions);
        actions = List.copyOf(actions);
        if (actions.isEmpty()) {
            throw new IllegalArgumentException("an effect needs at least one action");
        }
        boolean shopTrigger = trigger instanceof Trigger.ShopStart || trigger instanceof Trigger.ShopEnd;
        if (!shopTrigger && actions.stream().anyMatch(Action.Gold.class::isInstance)) {
            throw new IllegalArgumentException("GOLD is only valid under SHOP_START or SHOP_END, not " + trigger);
        }
        if (!(trigger instanceof Trigger.OnHitTaken) && actions.stream().anyMatch(Action.ReduceIncomingDamage.class::isInstance)) {
            throw new IllegalArgumentException("REDUCE_INCOMING_DAMAGE is only valid under ON_HIT_TAKEN, not " + trigger);
        }
    }

    boolean firesOnCooldown() {
        return trigger instanceof Trigger.OnCooldown;
    }

    boolean firesOnOwnCooldown() {
        return firesOnCooldown() && starTag.isEmpty();
    }

    boolean reaches(ModifierTarget target) {
        return actions.stream().anyMatch(action -> action instanceof Action.Modifier modifier && modifier.target() == target);
    }

    boolean countsBagItems() {
        return conditions.stream().anyMatch(Condition.BagItemCountAtLeast.class::isInstance);
    }

    boolean countsStarTargets() {
        return conditions.stream().anyMatch(Condition.StarTargetCountAtLeast.class::isInstance);
    }
}
