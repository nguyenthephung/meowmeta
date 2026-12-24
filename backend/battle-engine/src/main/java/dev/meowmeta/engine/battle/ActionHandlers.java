package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.CleanseCount;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.StatusKind;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.HeroHealed;
import dev.meowmeta.engine.event.MilliStaminaDelta;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaChanged;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.layout.InstanceId;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Battle semantics of each MVP action (GDD 6.3 action table); PASSIVE-only modifiers live in {@link EffectInterpreter}. */
final class ActionHandlers {
    private final Map<Side, SideRuntime> sides;
    private final SeededRng rng;
    private final List<BattleEvent> events;
    private final TriggerDispatcher dispatcher;

    ActionHandlers(Map<Side, SideRuntime> sides, SeededRng rng, List<BattleEvent> events, TriggerDispatcher dispatcher) {
        this.sides = sides;
        this.rng = rng;
        this.events = events;
        this.dispatcher = dispatcher;
    }

    static TriggeredEffect.Step step(Source source, Action action) {
        return switch (action) {
            case Action.Damage damage -> damageStep(source, damage);
            case Action.GainStatus gain -> (handlers, context) -> handlers.gainStatus(context, gain.status(), context.amplified(gain.stacks()));
            case Action.ApplyStatus apply -> (handlers, context) -> handlers.applyStatus(context, apply.status(), context.amplified(apply.stacks()));
            case Action.Heal heal -> (handlers, context) -> handlers.heal(context, context.amplified(heal.amount()));
            case Action.Stamina stamina -> (handlers, context) ->
                    handlers.stamina(context, new MilliStamina(context.amplified(stamina.amount().value())));
            case Action.DrainEnemyStamina drain -> (handlers, context) ->
                    handlers.drainEnemyStamina(context, new MilliStamina(context.amplified(drain.amount().value())));
            case Action.DestroyEnemyBlock destroy -> (handlers, context) -> handlers.destroyEnemyBlock(context, context.amplified(destroy.amount()));
            case Action.Cleanse cleanse -> (handlers, context) -> handlers.cleanse(context, cleanse);
            case Action.DamageBonus bonus -> (handlers, context) -> context.owner().applyDamageBonus(context.instance(), bonus);
            case Action.ReduceIncomingDamage reduce -> (handlers, context) -> reduceIncomingDamage(context, reduce);
            case Action.SpeedModifier speed -> throw EffectInterpreter.outsideMvp(speed);
            case Action.StarEffectAmplify amplify -> throw EffectInterpreter.outsideMvp(amplify);
            case Action.IncomingCritReduction reduction -> throw EffectInterpreter.outsideMvp(reduction);
            case Action.NegateIncomingStatus negate -> throw EffectInterpreter.outsideMvp(negate);
            case Action.ReduceIncomingStatus reduction -> throw EffectInterpreter.outsideMvp(reduction);
            case Action.CritBonus crit -> throw EffectInterpreter.outsideMvp(crit);
            case Action.DivineShield shield -> throw EffectInterpreter.outsideMvp(shield);
            case Action.FreezeItem freeze -> throw EffectInterpreter.outsideMvp(freeze);
            case Action.FreezeStamina freeze -> throw EffectInterpreter.outsideMvp(freeze);
            case Action.StealStatus steal -> throw EffectInterpreter.outsideMvp(steal);
            case Action.Retrigger retrigger -> throw EffectInterpreter.outsideMvp(retrigger);
            case Action.Revive revive -> throw EffectInterpreter.outsideMvp(revive);
            case Action.Gold gold -> throw EffectInterpreter.outsideMvp(gold);
        };
    }

    private static TriggeredEffect.Step damageStep(Source source, Action.Damage damage) {
        if (damage.cannotMiss()) {
            throw EffectInterpreter.outsideMvp(damage);
        }
        return switch (source) {
            case Source.OfItem item -> (handlers, context) -> handlers.damage(context, item.id(), damage);
            case Source.OfBag bag -> throw EffectInterpreter.outsideMvp("DAMAGE from bag " + bag.code());
        };
    }

    private void damage(ActionContext context, InstanceId itemId, Action.Damage damage) {
        SideRuntime attacker = context.owner();
        SideRuntime defender = opponent(attacker);
        ItemRuntime item = attacker.item(itemId);
        Tick tick = context.tick();
        AttackResolver.Swing swing = new AttackResolver.Swing(item.placed(), damage, item.damageBonus().value(), defender.defense().critReduction(),
                () -> dispatcher.onHitTaken(tick, defender.side(), damage.delivery()));
        AttackResolver.Strike strike = AttackResolver.resolve(tick, attacker.side(), swing, attacker.hero(), defender.hero(), rng);
        events.add(strike.event());
        item.recordDamage(strike.event().hpLost());
        item.recordHealed(strike.event().vampirismHealed());
        if (context.occasion() instanceof Occasion.Activation activation) {
            activation.recordDamage(strike.event().isMissed());
        }
        if (strike.defenderBlockDepleted()) {
            dispatcher.blockDepleted(tick, defender.side());
        }
        if (strike.attackerBlockDepleted()) {
            dispatcher.blockDepleted(tick, attacker.side());
        }
    }

    private void gainStatus(ActionContext context, StatusType status, int stacks) {
        SideRuntime owner = context.owner();
        int newTotal = owner.hero().statuses().add(status, stacks);
        if (status == StatusType.BLOCK) {
            owner.credited(context.source()).ifPresent(item -> item.recordBlockGained(stacks));
        }
        events.add(new StatusChanged(context.tick(), owner.side(), status, stacks, newTotal, Optional.of(context.source().id())));
    }

    private void applyStatus(ActionContext context, StatusType status, int stacks) {
        SideRuntime enemy = opponent(context.owner());
        int landing = enemy.defense().incoming(status, stacks);
        if (landing > 0) {
            int newTotal = enemy.hero().statuses().add(status, landing);
            events.add(new StatusChanged(context.tick(), enemy.side(), status, landing, newTotal, Optional.of(context.source().id())));
        }
    }

    private void heal(ActionContext context, int amount) {
        SideRuntime owner = context.owner();
        int healed = owner.hero().heal(amount);
        owner.credited(context.source()).ifPresent(item -> item.recordHealed(healed));
        events.add(new HeroHealed(context.tick(), owner.side(), context.source().id(), amount, healed));
    }

    private void stamina(ActionContext context, MilliStamina amount) {
        SideRuntime owner = context.owner();
        MilliStamina added = owner.hero().addStamina(amount);
        if (added.value() > 0) {
            events.add(new StaminaChanged(context.tick(), owner.side(), new MilliStaminaDelta(added.value()), owner.hero().milliStamina(),
                    context.source().id()));
        }
    }

    private void drainEnemyStamina(ActionContext context, MilliStamina amount) {
        SideRuntime enemy = opponent(context.owner());
        MilliStamina removed = enemy.hero().drainStamina(amount);
        if (removed.value() > 0) {
            events.add(new StaminaChanged(context.tick(), enemy.side(), new MilliStaminaDelta(-removed.value()), enemy.hero().milliStamina(),
                    context.source().id()));
        }
    }

    private void destroyEnemyBlock(ActionContext context, int amount) {
        SideRuntime enemy = opponent(context.owner());
        StatusBook statuses = enemy.hero().statuses();
        int removed = statuses.remove(StatusType.BLOCK, amount);
        if (removed == 0) {
            return;
        }
        int newTotal = statuses.stacks(StatusType.BLOCK);
        events.add(new StatusChanged(context.tick(), enemy.side(), StatusType.BLOCK, -removed, newTotal, Optional.of(context.source().id())));
        if (newTotal == 0) {
            dispatcher.blockDepleted(context.tick(), enemy.side());
        }
    }

    private void cleanse(ActionContext context, Action.Cleanse cleanse) {
        SideRuntime target = cleanse.from() == Hero.SELF ? context.owner() : opponent(context.owner());
        switch (cleanse.count()) {
            case CleanseCount.All all -> presentInStatusTypeOrder(target, cleanse.kind()).forEach(status -> removeAll(context, target, status));
            case CleanseCount.Groups groups -> {
                for (int pick = 0; pick < groups.count(); pick++) {
                    List<StatusType> present = presentInStatusTypeOrder(target, cleanse.kind());
                    if (present.isEmpty()) {
                        return;
                    }
                    removeAll(context, target, present.get(rng.below(present.size())));
                }
            }
        }
    }

    private void removeAll(ActionContext context, SideRuntime target, StatusType status) {
        StatusBook statuses = target.hero().statuses();
        int removed = statuses.remove(status, statuses.stacks(status));
        events.add(new StatusChanged(context.tick(), target.side(), status, -removed, 0, Optional.of(context.source().id())));
    }

    private static void reduceIncomingDamage(ActionContext context, Action.ReduceIncomingDamage reduce) {
        if (context.occasion() instanceof Occasion.HitTaken hit) {
            hit.reduceBy(context.amplified(reduce.amount()));
        }
    }

    private SideRuntime opponent(SideRuntime side) {
        return sides.get(side.side().opponent());
    }

    private static List<StatusType> presentInStatusTypeOrder(SideRuntime side, StatusKind kind) {
        StatusBook statuses = side.hero().statuses();
        return Arrays.stream(StatusType.values())
                .filter(status -> kindOf(status).filter(kind::equals).isPresent() && statuses.stacks(status) > 0)
                .toList();
    }

    private static Optional<StatusKind> kindOf(StatusType status) {
        return switch (status) {
            case BLOCK -> Optional.empty();
            case HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS -> Optional.of(StatusKind.BUFF);
            case POISON, BURN, BLIND, COLD -> Optional.of(StatusKind.DEBUFF);
        };
    }
}
