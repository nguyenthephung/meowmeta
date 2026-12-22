package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.rng.SeededRng;

final class AttackResolver {
    private static final int PERMILLE_SCALE = 1_000;

    private AttackResolver() {
    }

    static AttackRoll roll(Action.Damage damage, Permille hitChance, Permille critChance, SeededRng rng) {
        int accuracyDraw = rng.below(PERMILLE_SCALE);
        int critDraw = rng.below(PERMILLE_SCALE);
        int rolledDamage = damage.min() + rng.below(damage.max() - damage.min() + 1);
        if (accuracyDraw >= hitChance.value()) {
            return new AttackRoll.Miss();
        }
        return new AttackRoll.Hit(rolledDamage, critDraw < critChance.value());
    }
}
