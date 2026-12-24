package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.layout.InstanceId;
import java.util.Optional;

record EffectInstance<E extends BattleEffect>(Source source, E effect, Optional<ItemRuntime> starTarget) {
    record Key(InstanceId source, int effectIndex, Optional<InstanceId> starTarget) {
    }

    Key key() {
        return new Key(source.id(), effect.index(), starTarget.map(ItemRuntime::id));
    }

    int amplified(int value) {
        return starTarget.map(target -> target.amplified(value)).orElse(value);
    }
}
