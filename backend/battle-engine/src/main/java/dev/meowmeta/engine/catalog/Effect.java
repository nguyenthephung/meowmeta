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
    }

    boolean firesOnCooldown() {
        return trigger instanceof Trigger.OnCooldown;
    }

    boolean firesOnOwnCooldown() {
        return firesOnCooldown() && starTag.isEmpty();
    }
}
