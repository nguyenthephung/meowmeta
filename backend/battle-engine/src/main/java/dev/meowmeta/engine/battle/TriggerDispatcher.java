package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.Trigger;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.ItemTriggered;
import dev.meowmeta.engine.event.OutOfStamina;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

final class TriggerDispatcher {
    private final Map<Side, SideRuntime> sides;
    private final List<BattleEvent> events;
    private final EffectInterpreter interpreter;
    private final ActionHandlers handlers;

    TriggerDispatcher(Map<Side, SideRuntime> sides, SeededRng rng, List<BattleEvent> events) {
        this.sides = sides;
        this.events = events;
        this.interpreter = new EffectInterpreter(rng, sides);
        this.handlers = new ActionHandlers(sides, rng, events, this);
    }

    void battleStart(Side firstSide) {
        everySource(Tick.START, firstSide, Trigger.BattleStart.class);
    }

    void fatigueStart(Tick tick, Side firstSide) {
        everySource(tick, firstSide, Trigger.OnFatigueStart.class);
    }

    void triggerReadySources(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            SideRuntime runtime = sides.get(side);
            for (Source source : runtime.scanOrder()) {
                if (source instanceof Source.OfItem item && runtime.item(item.id()).isReady()) {
                    activate(tick, runtime, runtime.item(item.id()));
                }
                fireNonCooldown(tick, runtime, source, Trigger.EveryMs.class, trigger -> isDue(trigger, tick), new Occasion.Standalone());
            }
        }
    }

    int onHitTaken(Tick tick, Side defender, Delivery delivery) {
        SideRuntime runtime = sides.get(defender);
        Occasion.HitTaken hit = new Occasion.HitTaken();
        Predicate<Trigger> reacts = trigger -> trigger instanceof Trigger.OnHitTaken taken && (!taken.meleeOnly() || delivery == Delivery.MELEE);
        for (Source source : runtime.scanOrder()) {
            fireNonCooldown(tick, runtime, source, Trigger.OnHitTaken.class, reacts, hit);
        }
        return hit.reduction();
    }

    void blockDepleted(Tick tick, Side side) {
        SideRuntime runtime = sides.get(side);
        if (!runtime.markFirstBlockDepletion()) {
            return;
        }
        for (Source source : runtime.scanOrder()) {
            fireNonCooldown(tick, runtime, source, Trigger.OnBlockDepletedFirst.class, Trigger.OnBlockDepletedFirst.class::isInstance,
                    new Occasion.Standalone());
        }
    }

    void hpLowered(Tick tick, Side side) {
        SideRuntime runtime = sides.get(side);
        HeroState hero = runtime.hero();
        Predicate<Trigger> crossed = trigger -> trigger instanceof Trigger.OnHpBelow below && hero.hpBelow(below.threshold());
        for (Source source : runtime.scanOrder()) {
            List<EffectInstance<TriggeredEffect>> firstCrossings = runtime.instances(source, crossed).stream()
                    .filter(runtime::markHpBelowFired)
                    .toList();
            fire(tick, runtime, source, Trigger.OnHpBelow.class, firstCrossings, new Occasion.Standalone());
        }
    }

    void retrigger(Tick tick, SideRuntime runtime, ItemRuntime item) {
        runActivation(tick, runtime, item, new Occasion.Activation(true));
    }

    private void everySource(Tick tick, Side firstSide, Class<? extends Trigger> kind) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            SideRuntime runtime = sides.get(side);
            for (Source source : runtime.scanOrder()) {
                fireNonCooldown(tick, runtime, source, kind, kind::isInstance, new Occasion.Standalone());
            }
        }
    }

    private void activate(Tick tick, SideRuntime runtime, ItemRuntime item) {
        HeroState hero = runtime.hero();
        if (!hero.canPay(item.staminaCost())) {
            item.backOffForStamina();
            events.add(new OutOfStamina(tick, runtime.side(), item.id(), hero.milliStamina()));
            return;
        }
        hero.pay(item.staminaCost());
        item.fire();
        runActivation(tick, runtime, item, new Occasion.Activation(false));
    }

    private void runActivation(Tick tick, SideRuntime runtime, ItemRuntime item, Occasion.Activation activation) {
        List<EffectInstance<TriggeredEffect>> instances = runtime.activationInstances(item);
        emitTriggered(tick, runtime, item.source(), instances.stream().anyMatch(instance -> instance.effect().targetsEnemy()));
        for (EffectInstance<TriggeredEffect> instance : instances) {
            if (instance.effect().trigger() instanceof Trigger.OnHit && !activation.landed()) {
                continue;
            }
            runtime.countTrigger(instance);
            if (interpreter.conditionsHold(runtime, instance)) {
                run(new ActionContext(tick, runtime, instance, activation));
            }
        }
    }

    private void fireNonCooldown(
            Tick tick, SideRuntime runtime, Source source, Class<? extends Trigger> kind, Predicate<Trigger> due, Occasion occasion) {
        fire(tick, runtime, source, kind, runtime.instances(source, due), occasion);
    }

    private void fire(Tick tick, SideRuntime runtime, Source source, Class<? extends Trigger> kind,
            List<EffectInstance<TriggeredEffect>> instances, Occasion occasion) {
        List<EffectInstance<TriggeredEffect>> passing = new ArrayList<>();
        for (EffectInstance<TriggeredEffect> instance : instances) {
            runtime.countTrigger(instance);
            if (interpreter.conditionsHold(runtime, instance)) {
                passing.add(instance);
            }
        }
        if (passing.isEmpty()) {
            return;
        }
        emitTriggered(tick, runtime, source, runtime.triggeredEffects(source).stream()
                .anyMatch(effect -> kind.isInstance(effect.trigger()) && effect.targetsEnemy()));
        passing.forEach(instance -> run(new ActionContext(tick, runtime, instance, occasion)));
    }

    private void run(ActionContext context) {
        context.instance().effect().actions().forEach(step -> step.run(handlers, context));
    }

    private void emitTriggered(Tick tick, SideRuntime runtime, Source source, boolean targetsEnemy) {
        runtime.credited(source).ifPresent(ItemRuntime::recordTrigger);
        Side side = runtime.side();
        events.add(new ItemTriggered(tick, side, source.id(), source.code(), targetsEnemy ? side.opponent() : side, runtime.starCount(source),
                runtime.hero().milliStamina()));
    }

    private static boolean isDue(Trigger trigger, Tick tick) {
        return trigger instanceof Trigger.EveryMs every && tick.value() % (every.interval().value() / EngineLimits.TICK_MS) == 0;
    }

    static boolean targetsEnemy(Action action) {
        return switch (action) {
            case Action.Damage damage -> true;
            case Action.ApplyStatus apply -> true;
            case Action.DestroyEnemyBlock destroy -> true;
            case Action.DrainEnemyStamina drain -> true;
            case Action.FreezeItem freeze -> true;
            case Action.FreezeStamina freeze -> true;
            case Action.StealStatus steal -> true;
            case Action.Cleanse cleanse -> cleanse.from() == Hero.ENEMY;
            case Action.GainStatus gain -> false;
            case Action.Heal heal -> false;
            case Action.Stamina stamina -> false;
            case Action.SpeedModifier modifier -> false;
            case Action.CritBonus bonus -> false;
            case Action.DamageBonus bonus -> false;
            case Action.StarEffectAmplify amplify -> false;
            case Action.ReduceIncomingDamage reduce -> false;
            case Action.IncomingCritReduction reduce -> false;
            case Action.NegateIncomingStatus negate -> false;
            case Action.ReduceIncomingStatus reduce -> false;
            case Action.DivineShield shield -> false;
            case Action.Retrigger retrigger -> false;
            case Action.Gold gold -> false;
            case Action.OnSaleChanceBonus bonus -> false;
            case Action.Revive revive -> false;
        };
    }
}
