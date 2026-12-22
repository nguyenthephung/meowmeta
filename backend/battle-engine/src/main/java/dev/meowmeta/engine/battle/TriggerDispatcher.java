package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Effect;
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
import java.util.stream.Stream;

/** Decides which effects fire at each GDD 6.3 trigger point, emits their ItemTriggered and runs them in D1 order. */
final class TriggerDispatcher {
    private final Map<Side, SideRuntime> sides;
    private final List<BattleEvent> events;
    private final EffectInterpreter interpreter;
    private final ActionHandlers handlers;

    TriggerDispatcher(Map<Side, SideRuntime> sides, SeededRng rng, List<BattleEvent> events) {
        this.sides = sides;
        this.events = events;
        this.interpreter = new EffectInterpreter(rng);
        this.handlers = new ActionHandlers(sides, rng, events, this);
    }

    void battleStart(Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            SideRuntime runtime = sides.get(side);
            for (Source source : runtime.scanOrder()) {
                fire(Tick.START, runtime, source, Trigger.BattleStart.class, Trigger.BattleStart.class::isInstance, new Occasion.Standalone());
            }
        }
    }

    /** GDD 6.1 step 3: per side in D1 order, each source in scan order runs a ready ON_COOLDOWN, then its due EVERY_MS. */
    void triggerReadySources(Tick tick, Side firstSide) {
        for (Side side : List.of(firstSide, firstSide.opponent())) {
            SideRuntime runtime = sides.get(side);
            for (Source source : runtime.scanOrder()) {
                if (source instanceof Source.OfItem item && runtime.item(item.id()).isReady()) {
                    activate(tick, runtime, runtime.item(item.id()));
                }
                fire(tick, runtime, source, Trigger.EveryMs.class, trigger -> isDue(trigger, tick), new Occasion.Standalone());
            }
        }
    }

    /** Step 4 of the hit chain; returns the total REDUCE_INCOMING_DAMAGE of the defender's ON_HIT_TAKEN effects. */
    int onHitTaken(Tick tick, Side defender, Delivery delivery) {
        SideRuntime runtime = sides.get(defender);
        Occasion.HitTaken hit = new Occasion.HitTaken();
        Predicate<Trigger> reacts = trigger -> trigger instanceof Trigger.OnHitTaken taken && (!taken.meleeOnly() || delivery == Delivery.MELEE);
        for (Source source : runtime.scanOrder()) {
            fire(tick, runtime, source, Trigger.OnHitTaken.class, reacts, hit);
        }
        return hit.reduction();
    }

    void blockDepleted(Tick tick, Side side) {
        SideRuntime runtime = sides.get(side);
        if (!runtime.markFirstBlockDepletion()) {
            return;
        }
        for (Source source : runtime.scanOrder()) {
            fire(tick, runtime, source, Trigger.OnBlockDepletedFirst.class, Trigger.OnBlockDepletedFirst.class::isInstance,
                    new Occasion.Standalone());
        }
    }

    private void activate(Tick tick, SideRuntime runtime, ItemRuntime item) {
        HeroState hero = runtime.hero();
        if (!hero.canPay(item.staminaCost())) {
            item.backOffForStamina();
            events.add(new OutOfStamina(tick, runtime.side(), item.id()));
            return;
        }
        hero.pay(item.staminaCost());
        item.fire();
        List<EffectInstance> instances = runtime.activationInstances(item);
        emitTriggered(tick, runtime, item.source(), targetsEnemy(instances.stream().map(EffectInstance::effect)));
        Occasion.Activation activation = new Occasion.Activation();
        for (EffectInstance instance : instances) {
            if (instance.effect().trigger() instanceof Trigger.OnHit && !activation.landed()) {
                continue;
            }
            runtime.countTrigger(instance);
            if (interpreter.conditionsHold(runtime, instance)) {
                run(new ActionContext(tick, runtime, instance, activation));
            }
        }
    }

    /** Non-cooldown triggers: conditions of every due effect first, then one ItemTriggered and the passing effects' actions. */
    private void fire(Tick tick, SideRuntime runtime, Source source, Class<? extends Trigger> kind, Predicate<Trigger> due, Occasion occasion) {
        List<EffectInstance> passing = new ArrayList<>();
        for (EffectInstance instance : runtime.instances(source, effect -> due.test(effect.trigger()))) {
            runtime.countTrigger(instance);
            if (interpreter.conditionsHold(runtime, instance)) {
                passing.add(instance);
            }
        }
        if (passing.isEmpty()) {
            return;
        }
        emitTriggered(tick, runtime, source, targetsEnemy(source.effects().stream().filter(effect -> kind.isInstance(effect.trigger()))));
        passing.forEach(instance -> run(new ActionContext(tick, runtime, instance, occasion)));
    }

    private void run(ActionContext context) {
        context.instance().effect().actions().forEach(action -> handlers.run(action, context));
    }

    private void emitTriggered(Tick tick, SideRuntime runtime, Source source, boolean targetsEnemy) {
        runtime.credited(source).ifPresent(ItemRuntime::recordTrigger);
        Side side = runtime.side();
        events.add(new ItemTriggered(tick, side, source.id(), source.code(), targetsEnemy ? side.opponent() : side, runtime.starCount(source)));
    }

    private static boolean isDue(Trigger trigger, Tick tick) {
        return trigger instanceof Trigger.EveryMs every && tick.value() % (every.interval().value() / EngineLimits.TICK_MS) == 0;
    }

    private static boolean targetsEnemy(Stream<Effect> effects) {
        return effects.flatMap(effect -> effect.actions().stream()).anyMatch(TriggerDispatcher::targetsEnemy);
    }

    private static boolean targetsEnemy(Action action) {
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
            case Action.Revive revive -> false;
        };
    }
}
