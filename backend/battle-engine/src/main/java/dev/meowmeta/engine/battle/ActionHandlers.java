package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.EngineLimits;
import dev.meowmeta.engine.catalog.Action;
import dev.meowmeta.engine.catalog.CleanseCount;
import dev.meowmeta.engine.catalog.Hero;
import dev.meowmeta.engine.catalog.MilliStamina;
import dev.meowmeta.engine.catalog.Millis;
import dev.meowmeta.engine.catalog.ModifierTarget;
import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusKind;
import dev.meowmeta.engine.catalog.StatusType;
import dev.meowmeta.engine.event.BattleEvent;
import dev.meowmeta.engine.event.DivineShieldChanged;
import dev.meowmeta.engine.event.HeroHealed;
import dev.meowmeta.engine.event.ItemFrozen;
import dev.meowmeta.engine.event.MilliStaminaDelta;
import dev.meowmeta.engine.event.Side;
import dev.meowmeta.engine.event.StaminaChanged;
import dev.meowmeta.engine.event.StaminaFrozen;
import dev.meowmeta.engine.event.StatusChanged;
import dev.meowmeta.engine.event.Tick;
import dev.meowmeta.engine.rng.SeededRng;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.IntSupplier;

final class ActionHandlers {
    private static final Permille NO_BONUS = new Permille(0);
    private static final long PERMILLE_SCALE = 1_000;
    private static final int FROZEN_FOR_THE_REST_OF_THE_BATTLE = EngineLimits.MAX_TICKS + 1;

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

    static TriggeredEffect.Step step(Action action) {
        return switch (action) {
            case Action.Damage damage -> (handlers, context) -> handlers.damage(context, damage);
            case Action.GainStatus gain -> (handlers, context) -> handlers.gainStatus(context, gain);
            case Action.ApplyStatus apply -> (handlers, context) -> handlers.applyStatus(context, apply.status(), context.amplified(apply.stacks()));
            case Action.Heal heal -> (handlers, context) -> handlers.heal(context, context.amplified(heal.amount()));
            case Action.Stamina stamina -> (handlers, context) ->
                    handlers.stamina(context, new MilliStamina(context.amplified(stamina.amount().value())));
            case Action.DrainEnemyStamina drain -> (handlers, context) ->
                    handlers.drainEnemyStamina(context, new MilliStamina(context.amplified(drain.amount().value())));
            case Action.DestroyEnemyBlock destroy -> (handlers, context) -> handlers.destroyEnemyBlock(context, context.amplified(destroy.amount()));
            case Action.Cleanse cleanse -> (handlers, context) -> handlers.cleanse(context, cleanse);
            case Action.DamageBonus bonus -> (handlers, context) -> context.owner().applyDamageBonus(context.instance(), bonus);
            case Action.CritBonus crit -> (handlers, context) -> context.owner().applyCritBonus(context.instance(), crit);
            case Action.SpeedModifier speed -> (handlers, context) -> handlers.speedModifier(context, speed);
            case Action.StarEffectAmplify amplify -> (handlers, context) -> context.owner().applyStarEffectAmplify(context.instance(), amplify);
            case Action.ReduceIncomingDamage reduce -> (handlers, context) -> reduceIncomingDamage(context, reduce);
            case Action.IncomingCritReduction reduction -> (handlers, context) ->
                    context.owner().defense().addCritReduction(new Permille(context.amplified(reduction.reduction().value())));
            case Action.NegateIncomingStatus negate -> (handlers, context) ->
                    context.owner().defense().addNegatePool(negate.statuses(), context.amplified(negate.stacks()));
            case Action.ReduceIncomingStatus reduction -> (handlers, context) -> context.owner().defense()
                    .addStatusReduction(reduction.statuses(), new Permille(context.amplified(reduction.reduction().value())));
            case Action.DivineShield shield -> (handlers, context) -> handlers.divineShield(context, shield);
            case Action.FreezeItem freeze -> (handlers, context) -> handlers.freezeItem(context, freeze);
            case Action.FreezeStamina freeze -> (handlers, context) -> handlers.freezeStamina(context, freeze);
            case Action.StealStatus steal -> (handlers, context) -> handlers.stealStatus(context, context.amplified(steal.stacks()));
            case Action.StealBlock steal -> (handlers, context) -> handlers.stealBlock(context, context.amplified(steal.share().value()));
            case Action.Retrigger retrigger -> (handlers, context) -> handlers.retrigger(context, retrigger.count());
            case Action.PassiveOnly passive -> throw new IllegalStateException("Effect only accepts " + passive + " under PASSIVE");
            case Action.Gold gold -> throw new IllegalStateException("Effect only accepts GOLD under SHOP_START or SHOP_END: " + gold);
            case Action.OnSaleChanceBonus bonus -> throw new IllegalStateException("Effect only accepts ON_SALE_CHANCE_BONUS under SHOP_ROLL: " + bonus);
        };
    }

    private void damage(ActionContext context, Action.Damage damage) {
        SideRuntime attacker = context.owner();
        SideRuntime defender = opponent(attacker);
        Optional<ItemRuntime> item = attacker.credited(context.source());
        Tick tick = context.tick();
        IntSupplier incomingReduction = context.occasion() instanceof Occasion.HitTaken
                ? () -> 0
                : () -> dispatcher.onHitTaken(tick, defender.side(), damage.delivery());
        Action.Damage given = new Action.Damage(attacker.given(context.source(), damage.min()), attacker.given(context.source(), damage.max()),
                damage.delivery(), damage.ignoreBlock(), damage.cannotMiss());
        StackReader stacks = scaling -> (scaling.hero() == Hero.SELF ? attacker : defender).hero().statuses().stacks(scaling.status())
                / scaling.stacks();
        AttackResolver.Swing swing = new AttackResolver.Swing(context.source().id(),
                item.map(ItemRuntime::isWeaponOrCat).orElse(false),
                given,
                item.map(runtime -> runtime.damageBonus(stacks)).orElse(0),
                item.map(runtime -> runtime.damageAmplify(stacks)).orElse(NO_BONUS),
                item.map(ItemRuntime::critBonus).orElse(NO_BONUS),
                defender.defense().critReduction(),
                incomingReduction);
        AttackResolver.Strike strike = AttackResolver.resolve(tick, attacker.side(), swing, attacker.hero(), defender.hero(), rng);
        if (strike.divineShieldBroken()) {
            events.add(new DivineShieldChanged(tick, defender.side(), -1, defender.hero().divineShieldCharges()));
        }
        events.add(strike.event());
        if (strike.blindConsumed()) {
            events.add(new StatusChanged(tick, attacker.side(), StatusType.BLIND, -1,
                    attacker.hero().statuses().stacks(StatusType.BLIND), Optional.empty()));
        }
        item.ifPresent(runtime -> {
            runtime.recordDamage(strike.event().hpLost());
            runtime.recordHealed(strike.event().vampirismHealed());
        });
        if (context.occasion() instanceof Occasion.Activation activation) {
            activation.recordDamage(strike.event().isMissed());
        }
        if (strike.defenderBlockDepleted()) {
            dispatcher.blockDepleted(tick, defender.side());
        }
        if (strike.attackerBlockDepleted()) {
            dispatcher.blockDepleted(tick, attacker.side());
        }
        if (strike.event().hpLost() > 0) {
            dispatcher.hpLowered(tick, defender.side());
        }
        if (strike.event().thornsHpLost() > 0) {
            dispatcher.hpLowered(tick, attacker.side());
        }
        if (strike.event().isCrit()) {
            dispatcher.crit(tick, attacker.side());
        }
    }

    private void gainStatus(ActionContext context, Action.GainStatus gain) {
        SideRuntime owner = context.owner();
        int stacks = context.amplified(gain.stacks());
        if (gain.perGoldHeld().isPresent()) {
            Action.GainStatus.PerGoldHeld perGold = gain.perGoldHeld().orElseThrow();
            stacks = Math.multiplyExact(stacks, owner.goldHeld() / perGold.gold());
            if (perGold.maxStacks().isPresent()) {
                stacks = Math.min(stacks, perGold.maxStacks().getAsInt());
            }
        }
        int gained = statusGain(owner, context.source(), gain.status(), stacks);
        if (gained == 0) {
            return;
        }
        int newTotal = owner.hero().statuses().add(gain.status(), gained);
        if (gain.status() == StatusType.BLOCK) {
            owner.credited(context.source()).ifPresent(item -> item.recordBlockGained(gained));
        }
        events.add(new StatusChanged(context.tick(), owner.side(), gain.status(), gained, newTotal, Optional.of(context.source().id())));
        dispatcher.statusRaised(context.tick(), owner.side(), gain.status(), gained);
    }

    private void applyStatus(ActionContext context, StatusType status, int stacks) {
        SideRuntime enemy = opponent(context.owner());
        int landing = enemy.defense().landingStacks(status, stacks);
        if (landing > 0) {
            int newTotal = enemy.hero().statuses().add(status, landing);
            events.add(new StatusChanged(context.tick(), enemy.side(), status, landing, newTotal, Optional.of(context.source().id())));
            dispatcher.statusRaised(context.tick(), enemy.side(), status, landing);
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

    private void speedModifier(ActionContext context, Action.SpeedModifier speed) {
        SideRuntime owner = context.owner();
        List<ItemRuntime> targets = owner.modifierTargets(context.instance(), speed.target(), speed.targetTags());
        if (speed.target() == ModifierTarget.RANDOM_OWN_ITEM && !targets.isEmpty()) {
            targets = List.of(targets.get(rng.below(targets.size())));
        }
        owner.applySpeedModifier(context.instance(), speed, speed.duration().map(duration -> lastTick(context.tick(), duration)), targets);
    }

    private void cleanse(ActionContext context, Action.Cleanse cleanse) {
        SideRuntime target = cleanse.from() == Hero.SELF ? context.owner() : opponent(context.owner());
        switch (cleanse.count()) {
            case CleanseCount.All all -> target.hero().statuses().present(cleanse.kind()).forEach(status -> removeAll(context, target, status));
            case CleanseCount.Groups groups -> {
                for (int pick = 0; pick < groups.count(); pick++) {
                    List<StatusType> present = target.hero().statuses().present(cleanse.kind());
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

    private void divineShield(ActionContext context, Action.DivineShield shield) {
        SideRuntime owner = context.owner();
        int newTotal = owner.hero().addDivineShield(shield.charges(), shield.minDamage());
        events.add(new DivineShieldChanged(context.tick(), owner.side(), shield.charges(), newTotal));
    }

    private void freezeItem(ActionContext context, Action.FreezeItem freeze) {
        SideRuntime enemy = opponent(context.owner());
        List<ItemRuntime> candidates = enemy.cooldownItems();
        if (candidates.isEmpty()) {
            return;
        }
        ItemRuntime frozen = switch (freeze.selector()) {
            case MOST_EXPENSIVE_ENEMY_ITEM -> mostExpensive(candidates);
            case RANDOM_ENEMY_ITEM -> candidates.get(rng.below(candidates.size()));
        };
        int untilTick = frozen.freezeUntil(frozenUntil(context.tick(), freeze.duration()));
        events.add(new ItemFrozen(context.tick(), enemy.side(), frozen.id(), untilTick));
    }

    private void freezeStamina(ActionContext context, Action.FreezeStamina freeze) {
        SideRuntime enemy = opponent(context.owner());
        int untilTick = enemy.hero().freezeStaminaUntil(frozenUntil(context.tick(), freeze.duration()));
        events.add(new StaminaFrozen(context.tick(), enemy.side(), untilTick));
    }

    private void stealStatus(ActionContext context, int stacks) {
        SideRuntime owner = context.owner();
        SideRuntime enemy = opponent(owner);
        for (int steal = 0; steal < stacks; steal++) {
            List<StatusType> buffs = enemy.hero().statuses().present(StatusKind.BUFF);
            if (buffs.isEmpty()) {
                return;
            }
            StatusType status = buffs.get(rng.below(buffs.size()));
            enemy.hero().statuses().remove(status, 1);
            events.add(new StatusChanged(context.tick(), enemy.side(), status, -1, enemy.hero().statuses().stacks(status),
                    Optional.of(context.source().id())));
            int newTotal = owner.hero().statuses().add(status, 1);
            events.add(new StatusChanged(context.tick(), owner.side(), status, 1, newTotal, Optional.of(context.source().id())));
            dispatcher.statusRaised(context.tick(), owner.side(), status, 1);
        }
    }

    private void stealBlock(ActionContext context, int permille) {
        SideRuntime owner = context.owner();
        SideRuntime enemy = opponent(owner);
        StatusBook enemyStatuses = enemy.hero().statuses();
        int stolen = enemyStatuses.remove(StatusType.BLOCK,
                (int) Math.min(enemyStatuses.stacks(StatusType.BLOCK), (long) enemyStatuses.stacks(StatusType.BLOCK) * permille / PERMILLE_SCALE));
        if (stolen == 0) {
            return;
        }
        events.add(new StatusChanged(context.tick(), enemy.side(), StatusType.BLOCK, -stolen, enemyStatuses.stacks(StatusType.BLOCK),
                Optional.of(context.source().id())));
        int newTotal = owner.hero().statuses().add(StatusType.BLOCK, stolen);
        events.add(new StatusChanged(context.tick(), owner.side(), StatusType.BLOCK, stolen, newTotal, Optional.of(context.source().id())));
        dispatcher.statusRaised(context.tick(), owner.side(), StatusType.BLOCK, stolen);
    }

    private void retrigger(ActionContext context, int count) {
        if (context.occasion() instanceof Occasion.Activation activation && activation.retriggered()) {
            return;
        }
        SideRuntime owner = context.owner();
        List<ItemRuntime> candidates = new ArrayList<>(owner.starLinkedCooldownItems(context.source()));
        for (int pick = 0; pick < count && !candidates.isEmpty(); pick++) {
            ItemRuntime chosen = candidates.remove(rng.below(candidates.size()));
            dispatcher.retrigger(context.tick(), owner, chosen);
        }
    }

    private static int statusGain(SideRuntime owner, Source source, StatusType status, int stacks) {
        return owner.credited(source).map(item -> item.statusGain(status, stacks)).orElse(stacks);
    }

    private static ItemRuntime mostExpensive(List<ItemRuntime> candidates) {
        ItemRuntime best = candidates.getFirst();
        for (ItemRuntime candidate : candidates) {
            if (candidate.placed().item().price() > best.placed().item().price()) {
                best = candidate;
            }
        }
        return best;
    }

    private static int lastTick(Tick tick, Millis duration) {
        return Math.addExact(tick.value(), duration.value() / EngineLimits.TICK_MS);
    }

    private static int frozenUntil(Tick tick, Millis duration) {
        return Math.min(FROZEN_FOR_THE_REST_OF_THE_BATTLE, lastTick(tick, duration));
    }

    private static void reduceIncomingDamage(ActionContext context, Action.ReduceIncomingDamage reduce) {
        if (context.occasion() instanceof Occasion.HitTaken hit) {
            hit.reduceBy(context.amplified(reduce.amount()));
        }
    }

    private SideRuntime opponent(SideRuntime side) {
        return sides.get(side.side().opponent());
    }
}
