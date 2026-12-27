package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Condition;
import dev.meowmeta.engine.catalog.Effect;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusKind;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

final class EffectInterpreter {
    private static final int PERMILLE_SCALE = 1_000;

    private final SeededRng rng;
    private final Map<Side, SideRuntime> sides;

    EffectInterpreter(SeededRng rng, Map<Side, SideRuntime> sides) {
        this.rng = rng;
        this.sides = sides;
    }

    static void applyStarEffectAmplifiers(SideRuntime side, List<EffectInstance<PassiveEffect>> passives) {
        passives.forEach(passive -> passive.effect().amplifiers().forEach(step -> step.apply(side, passive)));
    }

    static void applyModifiersAfterAmplifiers(SideRuntime side, List<EffectInstance<PassiveEffect>> passives) {
        passives.forEach(passive -> passive.effect().modifiers().forEach(step -> step.apply(side, passive)));
    }

    static PassiveEffect passive(int index, Effect effect) {
        List<PassiveEffect.Step> amplifiers = new ArrayList<>();
        List<PassiveEffect.Step> modifiers = new ArrayList<>();
        for (Action action : effect.actions()) {
            if (!(action instanceof Action.PassiveAction standing)) {
                throw new IllegalStateException("Effect only accepts PassiveAction variants under PASSIVE: " + action);
            }
            (standing instanceof Action.StarEffectAmplify ? amplifiers : modifiers).add(passiveStep(standing));
        }
        return new PassiveEffect(index, effect.starTag(), amplifiers, modifiers);
    }

    static TriggeredEffect.Check condition(Source source, Condition condition) {
        return switch (condition) {
            case Condition.Chance chance -> (rng, side, enemy, key) -> rng.below(PERMILLE_SCALE) < chance.chance().value();
            case Condition.EveryNthTrigger nth -> (rng, side, enemy, key) -> side.triggerCount(key) % nth.n() == 0;
            case Condition.StarTargetCountAtLeast atLeast -> (rng, side, enemy, key) -> side.starCount(source) >= atLeast.count();
            case Condition.BagItemCountAtLeast atLeast -> (rng, side, enemy, key) -> side.ownedItems(source).size() >= atLeast.count();
            case Condition.HpBelow below -> (rng, side, enemy, key) -> side.hero().hpBelow(below.threshold());
            case Condition.EnemyHasStatus status -> (rng, side, enemy, key) ->
                    enemy.hero().statuses().stacks(status.status()) >= status.atLeast();
            case Condition.EnemyDebuffCountAtLeast debuffs -> (rng, side, enemy, key) ->
                    enemy.hero().statuses().totalStacks(StatusKind.DEBUFF) >= debuffs.count();
        };
    }

    boolean conditionsHold(SideRuntime side, EffectInstance<TriggeredEffect> instance) {
        SideRuntime enemy = sides.get(side.side().opponent());
        return instance.effect().conditions().stream().allMatch(check -> check.holds(rng, side, enemy, instance.key()));
    }

    private static PassiveEffect.Step passiveStep(Action.PassiveAction action) {
        return switch (action) {
            case Action.StarEffectAmplify amplify -> (side, passive) -> side.applyStarEffectAmplify(passive, amplify);
            case Action.SpeedModifier speed -> (side, passive) -> side.applySpeedModifier(passive, speed, Optional.empty());
            case Action.DamageBonus bonus -> (side, passive) -> side.applyDamageBonus(passive, bonus);
            case Action.CritBonus crit -> (side, passive) -> side.applyCritBonus(passive, crit);
            case Action.IncomingCritReduction reduction -> (side, passive) ->
                    side.defense().addCritReduction(new Permille(passive.amplified(reduction.reduction().value())));
            case Action.ReduceIncomingStatus reduction -> (side, passive) ->
                    side.defense().addStatusReduction(reduction.statuses(), new Permille(passive.amplified(reduction.reduction().value())));
            case Action.NegateIncomingStatus negate -> (side, passive) ->
                    side.defense().addNegatePool(negate.statuses(), passive.amplified(negate.stacks()));
            case Action.Revive revive -> (side, passive) -> side.addRevive(passive.source(), new Permille(passive.amplified(revive.hp().value())));
        };
    }
}
