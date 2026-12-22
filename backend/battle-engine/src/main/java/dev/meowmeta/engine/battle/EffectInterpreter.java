package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.List;

/** PASSIVE effects and conditions of the Phase 2 MVP effect DSL (GDD 6.3). */
final class EffectInterpreter {
    private static final int PERMILLE_SCALE = 1_000;
    private final SeededRng rng;

    EffectInterpreter(SeededRng rng) {
        this.rng = rng;
    }

    static UnsupportedOperationException outsideMvp(Object variant) {
        return new UnsupportedOperationException(variant + " is outside the Phase 2 MVP effect set (GDD Appendix A)");
    }

    /** Fails on triggers the battle never dispatches in Phase 2, so such an effect cannot be silently skipped. */
    static void requireDispatched(Trigger trigger) {
        switch (trigger) {
            case Trigger.Passive passive -> {
            }
            case Trigger.BattleStart start -> {
            }
            case Trigger.OnCooldown cooldown -> {
            }
            case Trigger.EveryMs every -> {
            }
            case Trigger.OnHit hit -> {
            }
            case Trigger.OnHitTaken taken -> {
            }
            case Trigger.OnBlockDepletedFirst depleted -> {
            }
            case Trigger.ShopStart shop -> {
            }
            case Trigger.ShopEnd shop -> {
            }
            case Trigger.OnHpBelow below -> throw outsideMvp(below);
            case Trigger.OnFatigueStart fatigue -> throw outsideMvp(fatigue);
        }
    }

    /** Tick 0, with the star matrix and before every BATTLE_START: STAR_EFFECT_AMPLIFY first, since other passives read it. */
    static void applyPassives(SideRuntime side) {
        List<EffectInstance> passives = side.scanOrder().stream()
                .flatMap(source -> side.instances(source, effect -> effect.trigger() instanceof Trigger.Passive).stream())
                .toList();
        for (EffectInstance passive : passives) {
            if (!passive.effect().conditions().isEmpty()) {
                throw outsideMvp(passive.effect().conditions());
            }
            for (Action action : passive.effect().actions()) {
                if (action instanceof Action.StarEffectAmplify amplify) {
                    side.modifierTargets(passive.source(), amplify.target()).forEach(item -> item.addAmplify(amplify.bonus().value()));
                }
            }
        }
        for (EffectInstance passive : passives) {
            passive.effect().actions().forEach(action -> applyPassive(side, passive, action));
        }
    }

    boolean conditionsHold(SideRuntime side, EffectInstance instance) {
        for (Condition condition : instance.effect().conditions()) {
            if (!holds(side, instance, condition)) {
                return false;
            }
        }
        return true;
    }

    private boolean holds(SideRuntime side, EffectInstance instance, Condition condition) {
        return switch (condition) {
            case Condition.Chance chance -> rng.below(PERMILLE_SCALE) < chance.chance().value();
            case Condition.EveryNthTrigger nth -> side.triggerCount(instance) % nth.n() == 0;
            case Condition.StarTargetCountAtLeast atLeast -> side.starCount(instance.source()) >= atLeast.count();
            case Condition.BagItemCountAtLeast atLeast -> side.bagItemCount(instance.source()) >= atLeast.count();
            case Condition.HpBelow below -> throw outsideMvp(below);
            case Condition.EnemyHasStatus status -> throw outsideMvp(status);
            case Condition.EnemyDebuffCountAtLeast debuffs -> throw outsideMvp(debuffs);
        };
    }

    private static void applyPassive(SideRuntime side, EffectInstance passive, Action action) {
        DefenseModifiers defense = side.defense();
        switch (action) {
            case Action.StarEffectAmplify amplify -> {
            }
            case Action.SpeedModifier speed ->
                    side.applyItemModifier(passive, speed.target(), speed.perStarMatch(), speed.bonus().value(), ItemRuntime::addSpeedBonus);
            case Action.DamageBonus bonus ->
                    side.applyItemModifier(passive, bonus.target(), bonus.perStarMatch(), bonus.amount(), ItemRuntime::addDamageBonus);
            case Action.IncomingCritReduction reduction -> defense.addCritReduction(passive.amplified(reduction.reduction().value()));
            case Action.ReduceIncomingStatus reduction ->
                    defense.addStatusReduction(reduction.statuses(), passive.amplified(reduction.reduction().value()));
            case Action.NegateIncomingStatus negate -> defense.addNegatePool(negate.statuses(), passive.amplified(negate.stacks()));
            case Action.Damage damage -> throw outsideMvp(damage);
            case Action.GainStatus gain -> throw outsideMvp(gain);
            case Action.ApplyStatus apply -> throw outsideMvp(apply);
            case Action.Heal heal -> throw outsideMvp(heal);
            case Action.Stamina stamina -> throw outsideMvp(stamina);
            case Action.DrainEnemyStamina drain -> throw outsideMvp(drain);
            case Action.CritBonus crit -> throw outsideMvp(crit);
            case Action.ReduceIncomingDamage reduce -> throw outsideMvp(reduce);
            case Action.DestroyEnemyBlock destroy -> throw outsideMvp(destroy);
            case Action.DivineShield shield -> throw outsideMvp(shield);
            case Action.FreezeItem freeze -> throw outsideMvp(freeze);
            case Action.FreezeStamina freeze -> throw outsideMvp(freeze);
            case Action.Cleanse cleanse -> throw outsideMvp(cleanse);
            case Action.StealStatus steal -> throw outsideMvp(steal);
            case Action.Retrigger retrigger -> throw outsideMvp(retrigger);
            case Action.Gold gold -> throw outsideMvp(gold);
            case Action.Revive revive -> throw outsideMvp(revive);
        }
    }
}
