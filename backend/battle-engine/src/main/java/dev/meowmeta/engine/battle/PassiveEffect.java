package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Tag;
import java.util.List;
import java.util.Optional;

/** Tick 0 passive steps in the phases GDD 6.3 needs: what an item gives, then what it receives through stars, then every modifier. */
record PassiveEffect(int index, Optional<Tag> starTag, List<Step> effectAmplifiers, List<Step> starAmplifiers, List<Step> modifiers)
        implements BattleEffect {

    @FunctionalInterface
    interface Step {
        void apply(SideRuntime side, EffectInstance<PassiveEffect> passive);
    }

    PassiveEffect {
        effectAmplifiers = List.copyOf(effectAmplifiers);
        starAmplifiers = List.copyOf(starAmplifiers);
        modifiers = List.copyOf(modifiers);
    }
}
