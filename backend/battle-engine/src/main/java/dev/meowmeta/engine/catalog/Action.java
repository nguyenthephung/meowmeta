package dev.meowmeta.engine.catalog;

import java.util.List;
import java.util.Optional;

/** What an effect does; one variant per {@code Action} branch of {@code catalog/schema/effect.schema.json}. */
public sealed interface Action {
    /** The actions GDD 6.3 accepts under {@code PASSIVE}: they hold for the whole battle from Tick 0. */
    sealed interface PassiveAction extends Action permits Modifier, IncomingCritReduction, NegateIncomingStatus, ReduceIncomingStatus, Revive {
    }
    /** The actions that change items picked by a {@link ModifierTarget}. */
    sealed interface Modifier extends PassiveAction permits SpeedModifier, CritBonus, DamageBonus, StarEffectAmplify {
        ModifierTarget target();
    }

    record Damage(int min, int max, Delivery delivery, Optional<Permille> ignoreBlock, boolean cannotMiss) implements Action {
        public Damage {
            if (min > max) {
                throw new IllegalArgumentException("DAMAGE min " + min + " exceeds max " + max);
            }
        }
    }

    record GainStatus(StatusType status, int stacks) implements Action {
    }

    record ApplyStatus(StatusType status, int stacks) implements Action {
    }

    record Heal(int amount) implements Action {
    }

    record Stamina(MilliStamina amount) implements Action {
    }

    record DrainEnemyStamina(MilliStamina amount) implements Action {
    }

    record SpeedModifier(ModifierTarget target, Permille bonus, boolean perStarMatch, Optional<Millis> duration) implements Modifier {
    }

    record CritBonus(ModifierTarget target, Permille bonus, boolean perStarMatch) implements Modifier {
    }

    /** GDD 6.3: the bonus is {@code amount}, times the source's star links, or times {@code floor(goldHeld / perGoldHeld)}. */
    record DamageBonus(ModifierTarget target, int amount, Scaling scaling) implements Modifier {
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

    record Revive(Permille hp) implements PassiveAction {
    }
}
