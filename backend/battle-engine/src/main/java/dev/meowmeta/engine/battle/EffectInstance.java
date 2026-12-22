package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Optional;

/**
 * One effect of {@code source} as it runs: once without starTag, or once per star target carrying the starTag (A2).
 * {@code effectIndex} is the catalog position of {@code effect} in the source's effect list.
 */
record EffectInstance(Source source, int effectIndex, Effect effect, Optional<ItemRuntime> starTarget) {
    record Key(InstanceId source, int effectIndex, Optional<InstanceId> starTarget) {
    }

    Key key() {
        return new Key(source.id(), effectIndex, starTarget.map(ItemRuntime::id));
    }

    /** STAR_EFFECT_AMPLIFY of the star target for values received through a starTag effect; unchanged otherwise. */
    int amplified(int value) {
        return starTarget.map(target -> target.amplified(value)).orElse(value);
    }
}
