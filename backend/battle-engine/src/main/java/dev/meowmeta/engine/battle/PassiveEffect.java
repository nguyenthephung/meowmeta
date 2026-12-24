package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Tag;
import java.util.List;
import java.util.Optional;

record PassiveEffect(int index, Optional<Tag> starTag, List<Step> amplifiers, List<Step> modifiers) implements BattleEffect {
    @FunctionalInterface
    interface Step {
        void apply(SideRuntime side, EffectInstance<PassiveEffect> passive);
    }

    PassiveEffect {
        amplifiers = List.copyOf(amplifiers);
        modifiers = List.copyOf(modifiers);
    }
}
