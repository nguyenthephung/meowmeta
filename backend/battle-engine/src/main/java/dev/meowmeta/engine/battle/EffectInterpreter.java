package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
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

    /** Tick 0, with the star matrix and before every BATTLE_START: STAR_EFFECT_AMPLIFY first, since other passives read it. */
    static void applyPassives(SideRuntime side) {
        List<EffectInstance<PassiveEffect>> passives = side.passiveInstances();
        passives.forEach(passive -> passive.effect().amplifiers().forEach(step -> step.apply(side, passive)));
        passives.forEach(passive -> passive.effect().modifiers().forEach(step -> step.apply(side, passive)));
    }

    static PassiveEffect passive(int index, Effect effect) {
        if (!effect.conditions().isEmpty()) {
            throw outsideMvp(effect.conditions());
        }
        List<PassiveEffect.Step> amplifiers = new ArrayList<>();
        List<PassiveEffect.Step> modifiers = new ArrayList<>();
        for (Action action : effect.actions()) {
            (action instanceof Action.StarEffectAmplify ? amplifiers : modifiers).add(passiveStep(action));
        }
        return new PassiveEffect(index, effect.starTag(), amplifiers, modifiers);
    }

    static TriggeredEffect.Check condition(Source source, Condition condition) {
        return switch (condition) {
            case Condition.Chance chance -> (rng, side, key) -> rng.below(PERMILLE_SCALE) < chance.chance().value();
            case Condition.EveryNthTrigger nth -> (rng, side, key) -> side.triggerCount(key) % nth.n() == 0;
            case Condition.StarTargetCountAtLeast atLeast -> (rng, side, key) -> side.starCount(source) >= atLeast.count();
            case Condition.BagItemCountAtLeast atLeast -> (rng, side, key) -> side.ownedItems(source).size() >= atLeast.count();
            case Condition.HpBelow below -> throw outsideMvp(below);
            case Condition.EnemyHasStatus status -> throw outsideMvp(status);
            case Condition.EnemyDebuffCountAtLeast debuffs -> throw outsideMvp(debuffs);
        };
    }

    boolean conditionsHold(SideRuntime side, EffectInstance<TriggeredEffect> instance) {
        return instance.effect().conditions().stream().allMatch(check -> check.holds(rng, side, instance.key()));
    }

    private static PassiveEffect.Step passiveStep(Action action) {
        return switch (action) {
            case Action.StarEffectAmplify amplify -> (side, passive) ->
                    side.modifierTargets(passive.source(), amplify.target()).forEach(item -> item.addAmplify(amplify.bonus().value()));
            case Action.SpeedModifier speed -> (side, passive) ->
                    side.applyItemModifier(passive, speed.target(), speed.perStarMatch(), speed.bonus().value(), ItemRuntime::addSpeedBonus);
            case Action.DamageBonus bonus -> (side, passive) ->
                    side.applyItemModifier(passive, bonus.target(), bonus.perStarMatch(), bonus.amount(), ItemRuntime::addDamageBonus);
            case Action.IncomingCritReduction reduction -> (side, passive) ->
                    side.defense().addCritReduction(passive.amplified(reduction.reduction().value()));
            case Action.ReduceIncomingStatus reduction -> (side, passive) ->
                    side.defense().addStatusReduction(reduction.statuses(), passive.amplified(reduction.reduction().value()));
            case Action.NegateIncomingStatus negate -> (side, passive) ->
                    side.defense().addNegatePool(negate.statuses(), passive.amplified(negate.stacks()));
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
        };
    }
}
