package dev.meowmeta.engine.catalog;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
/** What an effect does; one variant per {@code Action} branch of {@code catalog/schema/effect.schema.json}. */
public sealed interface Action {
    /** The actions GDD 6.3 accepts under {@code PASSIVE}: they hold for the whole battle from Tick 0. */
    sealed interface PassiveAction extends Action permits Modifier, PassiveOnly, IncomingCritReduction, NegateIncomingStatus, ReduceIncomingStatus {
    }
    /** The {@code PASSIVE} actions GDD 6.3 rejects under every other trigger. */
    sealed interface PassiveOnly extends PassiveAction permits Revive, DamageAmplify, StatusGainAmplify, EffectAmplify, StaminaCostReduction,
            FatigueDamageReduction, EnemyStatusTickInterval {
    }
    /** The actions that change items picked by a {@link ModifierTarget}. */
    sealed interface Modifier extends PassiveAction permits SpeedModifier, CritBonus, DamageBonus, StarEffectAmplify, DamageAmplify,
            StatusGainAmplify, EffectAmplify, StaminaCostReduction {
        ModifierTarget target();
    }
    /** GDD 6.3 {@code perStatusStacks}: a value times {@code floor(stacks of status on hero / stacks)}, read at each hit. */
    record PerStatusStacks(Hero hero, StatusType status, int stacks) implements DamageBonus.Scaling {
        public PerStatusStacks {
            if (stacks < 1) {
                throw new IllegalArgumentException("perStatusStacks.stacks must be positive: " + stacks);
            }
        }
    }
    record Damage(int min, int max, Delivery delivery, Optional<Permille> ignoreBlock, boolean cannotMiss) implements Action {
        /** {@code DamageAction.visual}: a client-only replay beam (GDD 7.1 "Canvas VFX"); combat never reads it, so it is not a component. */
        public enum Visual {
            LASER, LIGHTNING
        }
        public Damage {
            if (min > max) {
                throw new IllegalArgumentException("DAMAGE min " + min + " exceeds max " + max);
            }
        }
    }
    /** GDD 6.3: with {@code perGoldHeld} the gain is {@code stacks x floor(goldHeld / gold)}, capped at {@code maxStacks}. */
    record GainStatus(StatusType status, int stacks, Optional<PerGoldHeld> perGoldHeld) implements Action {
        public record PerGoldHeld(int gold, OptionalInt maxStacks) {
            public PerGoldHeld {
                if (gold < 1) {
                    throw new IllegalArgumentException("perGoldHeld must be positive: " + gold);
                }
            }
        }
    }
    record ApplyStatus(StatusType status, int stacks) implements Action {
    }
    record Heal(int amount) implements Action {
    }
    record Stamina(MilliStamina amount) implements Action {
    }
    record DrainEnemyStamina(MilliStamina amount) implements Action {
    }
    /** {@code targetTags} keeps only targets carrying one of them; empty keeps every target. */
    record SpeedModifier(ModifierTarget target, List<Tag> targetTags, Permille bonus, boolean perStarMatch, Optional<Millis> duration)
            implements Modifier {
        public SpeedModifier {
            targetTags = List.copyOf(targetTags);
        }
    }
    record CritBonus(ModifierTarget target, Permille bonus, boolean perStarMatch) implements Modifier {
    }
    /** GDD 6.3: the bonus is {@code amount}, times the source's star links, {@code floor(goldHeld / perGoldHeld)}, or a status factor. */
    record DamageBonus(ModifierTarget target, List<Tag> targetTags, int amount, Scaling scaling) implements Modifier {
        public sealed interface Scaling {
        }
        public record Flat() implements Scaling {
        }
        public record PerStarMatch() implements Scaling {
        }
        public record PerGoldHeld(int gold) implements Scaling {
            public PerGoldHeld {
                if (gold < 1) {
                    throw new IllegalArgumentException("perGoldHeld must be positive: " + gold);
                }
            }
        }
        public DamageBonus {
            targetTags = List.copyOf(targetTags);
        }
    }
    record StarEffectAmplify(ModifierTarget target, Permille bonus) implements Modifier {
    }
    record ReduceIncomingDamage(int amount) implements Action {
    }
    record IncomingCritReduction(Permille reduction) implements PassiveAction {
    }
    record NegateIncomingStatus(List<StatusType> statuses, int stacks) implements PassiveAction {
        public NegateIncomingStatus {
            statuses = List.copyOf(statuses);
        }
    }
    record ReduceIncomingStatus(List<StatusType> statuses, Permille reduction) implements PassiveAction {
        public ReduceIncomingStatus {
            statuses = List.copyOf(statuses);
        }
    }
    record DestroyEnemyBlock(int amount) implements Action {
    }
    record DivineShield(int charges, int minDamage) implements Action {
    }
    record FreezeItem(FreezeSelector selector, Millis duration) implements Action {
    }
    record FreezeStamina(Millis duration) implements Action {
    }
    record Cleanse(Hero from, StatusKind kind, CleanseCount count) implements Action {
    }
    record StealStatus(int stacks) implements Action {
    }
    record Retrigger(int count) implements Action {
    }
    record Gold(int amount) implements Action {
    }
    record OnSaleChanceBonus(Permille bonus) implements Action {
    }
    record Revive(Permille hp) implements PassiveOnly {
    }
    record DamageAmplify(ModifierTarget target, List<Tag> targetTags, Permille bonus, Optional<PerStatusStacks> perStatusStacks)
            implements Modifier, PassiveOnly {
        public DamageAmplify {
            targetTags = List.copyOf(targetTags);
        }
    }
    record StatusGainAmplify(ModifierTarget target, List<StatusType> statuses, Permille bonus) implements Modifier, PassiveOnly {
        public StatusGainAmplify {
            statuses = List.copyOf(statuses);
        }
    }
    record EffectAmplify(ModifierTarget target, Permille bonus) implements Modifier, PassiveOnly {
    }
    record StaminaCostReduction(ModifierTarget target, Permille reduction) implements Modifier, PassiveOnly {
    }
    record FatigueDamageReduction(Permille reduction) implements PassiveOnly {
    }
    /** {@code catalog/schema/effect.schema.json} allows only {@code POISON}. */
    record EnemyStatusTickInterval(StatusType status, Millis interval) implements PassiveOnly {
        public EnemyStatusTickInterval {
            if (status != StatusType.POISON) {
                throw new IllegalArgumentException("ENEMY_STATUS_TICK_INTERVAL only retimes POISON, not " + status);
            }
        }
    }
    record StealBlock(Permille share) implements Action {
    }
}
