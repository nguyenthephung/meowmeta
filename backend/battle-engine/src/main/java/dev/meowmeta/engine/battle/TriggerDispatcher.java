package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.Delivery;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.StatusType;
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
        everySource(Tick.START, firstSide, Trigger.AfterBattleStart.class);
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
                fireNonCooldown(tick, runtime, source, Trigger.AtMs.class, trigger -> isAt(trigger, tick), new Occasion.Standalone());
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
        fireOnce(tick, runtime, Trigger.OnHpBelow.class, crossed);
    }

    void crit(Tick tick, Side attacker) {
        SideRuntime runtime = sides.get(attacker);
        for (Source source : runtime.scanOrder()) {
            fireNonCooldown(tick, runtime, source, Trigger.OnCrit.class, Trigger.OnCrit.class::isInstance, new Occasion.Standalone());
        }
    }

    /** Right after a {@code StatusChanged} that raised {@code status} on {@code side} by {@code delta} (GDD 6.3). */
    void statusRaised(Tick tick, Side side, StatusType status, int delta) {
        if (status == StatusType.BLOCK) {
            blockGained(tick, sides.get(side), delta);
        }
        HeroState raised = sides.get(side).hero();
        Predicate<Trigger> reached = trigger -> trigger instanceof Trigger.OnEnemyStatusAtLeast atLeast
                && atLeast.status() == status && raised.statuses().stacks(status) >= atLeast.atLeast();
        fireOnce(tick, sides.get(side.opponent()), Trigger.OnEnemyStatusAtLeast.class, reached);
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

    private void fireOnce(Tick tick, SideRuntime runtime, Class<? extends Trigger> kind, Predicate<Trigger> due) {
        for (Source source : runtime.scanOrder()) {
            List<EffectInstance<TriggeredEffect>> firstTimes = runtime.instances(source, due).stream()
                    .filter(runtime::markFiredOnce)
                    .toList();
            fire(tick, runtime, source, kind, firstTimes, new Occasion.Standalone());
        }
    }

    private void blockGained(Tick tick, SideRuntime runtime, int delta) {
        int before = runtime.recordBlockGained(delta);
        int after = before + delta;
        for (Source source : runtime.scanOrder()) {
            List<EffectInstance<TriggeredEffect>> listening = runtime.instances(source, Trigger.OnBlockGained.class::isInstance);
            int rounds = listening.stream().mapToInt(instance -> milestonesCrossed(instance, before, after)).max().orElse(0);
            for (int round = 1; round <= rounds; round++) {
                int reached = round;
                fire(tick, runtime, source, Trigger.OnBlockGained.class,
                        listening.stream().filter(instance -> milestonesCrossed(instance, before, after) >= reached).toList(),
                        new Occasion.Standalone());
            }
        }
    }

    private void ownItemTriggered(Tick tick, SideRuntime runtime, ItemRuntime triggered) {
        for (Source source : runtime.scanOrder()) {
            Predicate<Trigger> listens = trigger -> trigger instanceof Trigger.OnOwnItemTriggered own
                    && runtime.listensTo(source, own.scope(), triggered);
            fireNonCooldown(tick, runtime, source, Trigger.OnOwnItemTriggered.class, listens, new Occasion.Standalone());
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
        ownItemTriggered(tick, runtime, item);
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

    private static int milestonesCrossed(EffectInstance<TriggeredEffect> instance, int before, int after) {
        return instance.effect().trigger() instanceof Trigger.OnBlockGained gained ? after / gained.per() - before / gained.per() : 0;
    }

    private static boolean isDue(Trigger trigger, Tick tick) {
        return trigger instanceof Trigger.EveryMs every && tick.value() % (every.interval().value() / EngineLimits.TICK_MS) == 0;
    }

    private static boolean isAt(Trigger trigger, Tick tick) {
        return trigger instanceof Trigger.AtMs at && tick.value() == at.at().value() / EngineLimits.TICK_MS;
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
            case Action.StealBlock steal -> true;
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
            case Action.PassiveOnly passive -> false;
        };
    }
}
