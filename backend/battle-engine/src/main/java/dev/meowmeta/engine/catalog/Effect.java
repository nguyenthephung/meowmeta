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
                    + "INCOMING_CRIT_REDUCTION, NEGATE_INCOMING_STATUS, REDUCE_INCOMING_STATUS, REVIVE, DAMAGE_AMPLIFY, STATUS_GAIN_AMPLIFY, "
                    + "EFFECT_AMPLIFY, STAMINA_COST_REDUCTION, FATIGUE_DAMAGE_REDUCTION or ENEMY_STATUS_TICK_INTERVAL: " + actions);
        }
        if (starTag.isPresent() && actions.stream()
                .anyMatch(action -> action instanceof Action.Modifier modifier && modifier.target() != ModifierTarget.STAR_TARGETS)) {
            throw new IllegalArgumentException("under starTag a modifier targets STAR_TARGETS, the granted target (A2): " + actions);
        }
        if (!passive && actions.stream().anyMatch(Action.PassiveOnly.class::isInstance)) {
            throw new IllegalArgumentException("REVIVE, DAMAGE_AMPLIFY, STATUS_GAIN_AMPLIFY, EFFECT_AMPLIFY, STAMINA_COST_REDUCTION, "
                    + "FATIGUE_DAMAGE_REDUCTION and ENEMY_STATUS_TICK_INTERVAL are only valid under PASSIVE, not " + trigger + ": " + actions);
        }
        if (actions.stream().anyMatch(action -> drawsARandomOwnItem(action) && (passive || !(action instanceof Action.SpeedModifier)))) {
            throw new IllegalArgumentException("RANDOM_OWN_ITEM is only valid for SPEED_MODIFIER under a trigger other than PASSIVE: " + actions);
        }
        if (trigger instanceof Trigger.OnCrit && actions.stream().anyMatch(Action.Damage.class::isInstance)) {
            throw new IllegalArgumentException("DAMAGE under ON_CRIT could crit again, so ON_CRIT takes no DAMAGE: " + actions);
        }
        if (trigger instanceof Trigger.OnOwnItemTriggered && actions.stream().anyMatch(Action.Retrigger.class::isInstance)) {
            throw new IllegalArgumentException("RETRIGGER under ON_OWN_ITEM_TRIGGERED would loop, so ON_OWN_ITEM_TRIGGERED takes no RETRIGGER: "
                    + actions);
        }
        if (trigger instanceof Trigger.OnBlockGained && actions.stream().anyMatch(Effect::gainsBlock)) {
            throw new IllegalArgumentException("an action gaining BLOCK under ON_BLOCK_GAINED would loop, so ON_BLOCK_GAINED takes none: "
                    + actions);
        }
    }
    private static boolean drawsARandomOwnItem(Action action) {
        return action instanceof Action.Modifier modifier && modifier.target() == ModifierTarget.RANDOM_OWN_ITEM;
    }
    private static boolean gainsBlock(Action action) {
        return action instanceof Action.StealBlock || action instanceof Action.GainStatus gain && gain.status() == StatusType.BLOCK;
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
