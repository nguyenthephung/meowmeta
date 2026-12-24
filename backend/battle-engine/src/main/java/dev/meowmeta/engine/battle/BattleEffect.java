package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Tag;
import java.util.Optional;

sealed interface BattleEffect permits PassiveEffect, TriggeredEffect {
    int index();

    Optional<Tag> starTag();
}
