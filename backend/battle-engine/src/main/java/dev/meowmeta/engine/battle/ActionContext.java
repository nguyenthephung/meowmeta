package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.event.Tick;

record ActionContext(Tick tick, SideRuntime owner, EffectInstance<TriggeredEffect> instance, Occasion occasion) {

    Source source() {
        return instance.source();
    }

    int amplified(int value) {
        return owner.amplified(instance, value);
    }
}
