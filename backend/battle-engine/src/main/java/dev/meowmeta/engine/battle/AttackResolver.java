package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.AttackResolved;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.function.IntSupplier;

final class AttackResolver {
    private static final int PERMILLE_SCALE = 1_000;
    private static final long HIT_PERMILLE_PER_STACK = 50;
    private static final long CRIT_PERMILLE_PER_LUCK = 30;
    private static final long MIN_HIT_CHANCE = 200;
    private static final Permille NO_IGNORED_BLOCK = new Permille(0);

    record Swing(InstanceId sourceId, boolean weaponOrCat, Action.Damage damage, int damageBonus, Permille damageAmplify, Permille critBonus,
            Permille incomingCritReduction, IntSupplier incomingDamageReduction) {
    }

    record Strike(AttackResolved event, boolean defenderBlockDepleted, boolean attackerBlockDepleted, boolean blindConsumed) {
        boolean divineShieldBroken() {
            return event.divineShieldBroken();
        }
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
        InstanceId sourceId = swing.sourceId();
        boolean weaponOrCat = swing.weaponOrCat();
        AttackRoll rolled = roll(swing.damage(), hitChance(attacker.statuses()), critChance(attacker.statuses(), swing.critBonus()), rng);
        if (rolled instanceof AttackRoll.Miss) {
            boolean blindConsumed = attacker.statuses().remove(StatusType.BLIND, 1) > 0;
            return new Strike(new AttackResolved(tick, side, sourceId, 0, false, true, false, 0, 0, 0, 0, 0, 0),
                    false, false, blindConsumed);
        }
        int empower = weaponOrCat ? attacker.statuses().stacks(StatusType.EMPOWER) : 0;
        AttackRoll attack = rolled.withFlatBonus(Math.addExact(swing.damageBonus(), empower)).amplified(swing.damageAmplify());
        int critResolved = attack.dealtDamage(swing.incomingCritReduction());
        int reduced = Math.max(0, critResolved - swing.incomingDamageReduction().getAsInt());
        boolean shieldBroken = defender.breakDivineShield(reduced);
        int dealt = shieldBroken ? 0 : reduced;
        Permille ignoreBlock = swing.damage().ignoreBlock().orElse(NO_IGNORED_BLOCK);
        HeroState.DamageTaken taken = defender.takeDamage(dealt, ignoreBlock);
        int vampirismHealed = weaponOrCat ? attacker.heal(Math.min(taken.total(), attacker.statuses().stacks(StatusType.VAMPIRISM))) : 0;
        boolean reflects = weaponOrCat && swing.damage().delivery() == Delivery.MELEE;
        int thornsReflected = reflects ? Math.min(taken.total(), defender.statuses().stacks(StatusType.THORNS)) : 0;
        HeroState.DamageTaken reflected = attacker.takeDamage(thornsReflected);
        AttackResolved event = new AttackResolved(tick, side, sourceId, attack.rawDamage(), attack.isCrit(), false,
                shieldBroken, taken.blockAbsorbed(), taken.hpLost(), vampirismHealed, thornsReflected, reflected.blockAbsorbed(), reflected.hpLost());
        return new Strike(event, taken.blockDepleted(), reflected.blockDepleted(), false);
    }

    static AttackRoll roll(Action.Damage damage, Permille hitChance, Permille critChance, SeededRng rng) {
        int accuracyDraw = rng.below(PERMILLE_SCALE);
        int critDraw = rng.below(PERMILLE_SCALE);
        int rolledDamage = damage.min() + rng.below(damage.max() - damage.min() + 1);
        if (!damage.cannotMiss() && accuracyDraw >= hitChance.value()) {
            return new AttackRoll.Miss();
        }
        return new AttackRoll.Hit(rolledDamage, critDraw < critChance.value());
    }
}
