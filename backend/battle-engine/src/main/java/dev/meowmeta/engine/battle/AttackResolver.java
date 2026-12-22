package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.catalog.Tag;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.PlacedItem;
import dev.meowmeta.engine.rng.SeededRng;

final class AttackResolver {
    private static final int PERMILLE_SCALE = 1_000;
    private static final long HIT_PERMILLE_PER_STACK = 50;
    private static final long CRIT_PERMILLE_PER_LUCK = 30;
    private static final long MIN_HIT_CHANCE = 200;

    private AttackResolver() {
    }

    static Permille hitChance(StatusBook attacker) {
        long chance = PERMILLE_SCALE
                + HIT_PERMILLE_PER_STACK * attacker.stacks(StatusType.LUCK)
                - HIT_PERMILLE_PER_STACK * attacker.stacks(StatusType.BLIND);
        return new Permille((int) Math.clamp(chance, MIN_HIT_CHANCE, PERMILLE_SCALE));
    }

    static Permille critChance(StatusBook attacker, Permille itemCritBonus) {
        long chance = CRIT_PERMILLE_PER_LUCK * attacker.stacks(StatusType.LUCK) + itemCritBonus.value();
        return new Permille((int) Math.min(chance, PERMILLE_SCALE));
    }

    static AttackResolved resolve(Tick tick, Side side, PlacedItem source, Action.Damage damage, HeroState attacker, HeroState defender,
            SeededRng rng) {
        boolean weaponOrCat = source.item().tags().contains(Tag.WEAPON) || source.item().tags().contains(Tag.CAT);
        Permille itemCritBonus = source.item().critBonus().orElse(new Permille(0));
        AttackRoll rolled = roll(damage, hitChance(attacker.statuses()), critChance(attacker.statuses(), itemCritBonus), rng);
        AttackRoll attack = weaponOrCat ? rolled.withFlatBonus(attacker.statuses().stacks(StatusType.EMPOWER)) : rolled;
        HeroState.DamageTaken taken = defender.takeDamage(attack.dealtDamage());
        int vampirismHealed = weaponOrCat ? attacker.heal(Math.min(taken.total(), attacker.statuses().stacks(StatusType.VAMPIRISM))) : 0;
        boolean reflects = weaponOrCat && damage.delivery() == Delivery.MELEE;
        int thornsReflected = reflects ? Math.min(taken.total(), defender.statuses().stacks(StatusType.THORNS)) : 0;
        attacker.takeDamage(thornsReflected);
        return new AttackResolved(tick, side, source.id(), attack.rawDamage(), attack.isCrit(), attack instanceof AttackRoll.Miss,
                false, taken.blockAbsorbed(), taken.hpLost(), vampirismHealed, thornsReflected);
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
