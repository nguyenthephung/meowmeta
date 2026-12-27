package dev.meowmeta.engine.catalog;

import java.util.List;
import java.util.Optional;

public record Effect(Trigger trigger, List<Condition> conditions, Optional<Tag> starTag, List<Action> actions) {
    public Effect {
        conditions = List.copyOf(conditions);
        actions = List.copyOf(actions);
        if (actions.isEmpty()) {
            throw new IllegalArgumentException("an effect needs at least one action");
        }
        boolean shopRoll = trigger instanceof Trigger.ShopRoll;
        if (shopRoll && !actions.stream().allMatch(Action.OnSaleChanceBonus.class::isInstance)) {
            throw new IllegalArgumentException("SHOP_ROLL only runs ON_SALE_CHANCE_BONUS actions: " + actions);
        }
        if (!shopRoll && actions.stream().anyMatch(Action.OnSaleChanceBonus.class::isInstance)) {
            throw new IllegalArgumentException("ON_SALE_CHANCE_BONUS is only valid under SHOP_ROLL, not " + trigger);
        }
        boolean shopTrigger = trigger instanceof Trigger.ShopStart || trigger instanceof Trigger.ShopEnd;
        if (!shopTrigger && actions.stream().anyMatch(Action.Gold.class::isInstance)) {
            throw new IllegalArgumentException("GOLD is only valid under SHOP_START or SHOP_END, not " + trigger);
        }
        if (!(trigger instanceof Trigger.OnHitTaken) && actions.stream().anyMatch(Action.ReduceIncomingDamage.class::isInstance)) {
            throw new IllegalArgumentException("REDUCE_INCOMING_DAMAGE is only valid under ON_HIT_TAKEN, not " + trigger);
        }
        boolean passive = trigger instanceof Trigger.Passive;
        if (passive && !conditions.isEmpty()) {
            throw new IllegalArgumentException("PASSIVE takes no conditions: " + conditions);
        }
        if (passive && !actions.stream().allMatch(Action.PassiveAction.class::isInstance)) {
            throw new IllegalArgumentException("PASSIVE only runs SPEED_MODIFIER, DAMAGE_BONUS, CRIT_BONUS, STAR_EFFECT_AMPLIFY, "
                    + "INCOMING_CRIT_REDUCTION, NEGATE_INCOMING_STATUS, REDUCE_INCOMING_STATUS or REVIVE: " + actions);
        }
        if (starTag.isPresent() && actions.stream()
                .anyMatch(action -> action instanceof Action.Modifier modifier && modifier.target() != ModifierTarget.STAR_TARGETS)) {
            throw new IllegalArgumentException("under starTag a modifier targets STAR_TARGETS, the granted target (A2): " + actions);
        }
        if (!passive && actions.stream().anyMatch(Action.Revive.class::isInstance)) {
            throw new IllegalArgumentException("REVIVE is only valid under PASSIVE, not " + trigger);
        }
    }

    boolean firesOnCooldown() {
        return trigger instanceof Trigger.OnCooldown;
    }

    boolean firesOnOwnCooldown() {
        return firesOnCooldown() && starTag.isEmpty();
    }

    boolean reaches(ModifierTarget target) {
        return actions.stream().anyMatch(action -> action instanceof Action.Modifier modifier && modifier.target() == target);
    }

    boolean countsBagItems() {
        return conditions.stream().anyMatch(Condition.BagItemCountAtLeast.class::isInstance);
    }

    boolean countsStarTargets() {
        return conditions.stream().anyMatch(Condition.StarTargetCountAtLeast.class::isInstance);
    }
}
