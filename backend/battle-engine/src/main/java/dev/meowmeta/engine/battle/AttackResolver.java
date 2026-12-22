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
import java.util.function.IntSupplier;

final class AttackResolver {
    private static final int PERMILLE_SCALE = 1_000;
    private static final long HIT_PERMILLE_PER_STACK = 50;
    private static final long CRIT_PERMILLE_PER_LUCK = 30;
    private static final long MIN_HIT_CHANCE = 200;
    private static final Permille NO_IGNORED_BLOCK = new Permille(0);

    /**
     * One DAMAGE action of {@code source}. {@code onHitTaken} runs the defender's ON_HIT_TAKEN sources at step 4 of the
     * GDD 6.3 hit chain and returns their total REDUCE_INCOMING_DAMAGE.
     */
    record Swing(PlacedItem source, Action.Damage damage, int damageBonus, Permille incomingCritReduction, IntSupplier onHitTaken) {
    }

    /** The resolved hit and whether it took the defender's or, through THORNS, the attacker's Block from above 0 to 0. */
    record Strike(AttackResolved event, boolean defenderBlockDepleted, boolean attackerBlockDepleted) {
    }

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

    static Strike resolve(Tick tick, Side side, Swing swing, HeroState attacker, HeroState defender, SeededRng rng) {
        PlacedItem source = swing.source();
        boolean weaponOrCat = source.item().tags().contains(Tag.WEAPON) || source.item().tags().contains(Tag.CAT);
        Permille itemCritBonus = source.item().critBonus().orElse(new Permille(0));
        AttackRoll rolled = roll(swing.damage(), hitChance(attacker.statuses()), critChance(attacker.statuses(), itemCritBonus), rng);
        if (rolled instanceof AttackRoll.Miss) {
            return new Strike(new AttackResolved(tick, side, source.id(), 0, false, true, false, 0, 0, 0, 0), false, false);
        }
        int empower = weaponOrCat ? attacker.statuses().stacks(StatusType.EMPOWER) : 0;
        AttackRoll attack = rolled.withFlatBonus(Math.addExact(swing.damageBonus(), empower));
        int critResolved = attack.dealtDamage(swing.incomingCritReduction());
        int dealt = Math.max(0, critResolved - swing.onHitTaken().getAsInt());
        Permille ignoreBlock = swing.damage().ignoreBlock().orElse(NO_IGNORED_BLOCK);
        HeroState.DamageTaken taken = defender.takeDamage(dealt, ignoreBlock);
        int vampirismHealed = weaponOrCat ? attacker.heal(Math.min(taken.total(), attacker.statuses().stacks(StatusType.VAMPIRISM))) : 0;
        boolean reflects = weaponOrCat && swing.damage().delivery() == Delivery.MELEE;
        int thornsReflected = reflects ? Math.min(taken.total(), defender.statuses().stacks(StatusType.THORNS)) : 0;
        HeroState.DamageTaken reflected = attacker.takeDamage(thornsReflected);
        AttackResolved event = new AttackResolved(tick, side, source.id(), attack.rawDamage(), attack.isCrit(), false,
                false, taken.blockAbsorbed(), taken.hpLost(), vampirismHealed, thornsReflected);
        return new Strike(event, taken.blockDepleted(), reflected.blockDepleted());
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
