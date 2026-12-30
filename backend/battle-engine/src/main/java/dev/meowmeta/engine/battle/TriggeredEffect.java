package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.List;
import java.util.Optional;

record TriggeredEffect(int index, Trigger trigger, Optional<Tag> starTag, boolean targetsEnemy, List<Check> conditions, List<Step> actions)
        implements BattleEffect {
    @FunctionalInterface
    interface Check {
        boolean holds(SeededRng rng, SideRuntime side, SideRuntime enemy, EffectInstance.Key key);
    }

    @FunctionalInterface
    interface Step {
        void run(ActionHandlers handlers, ActionContext context);
    }

    TriggeredEffect {
        conditions = List.copyOf(conditions);
        actions = List.copyOf(actions);
    }
}
