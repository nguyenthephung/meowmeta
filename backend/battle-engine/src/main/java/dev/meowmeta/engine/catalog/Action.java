package dev.meowmeta.engine.catalog;

import java.util.List;
import java.util.Optional;

/** What an effect does; one variant per {@code Action} branch of {@code catalog/schema/effect.schema.json}. */
public sealed interface Action {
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

    record SpeedModifier(ModifierTarget target, Permille bonus, boolean perStarMatch, Optional<Millis> duration) implements Action {
    }

    record CritBonus(ModifierTarget target, Permille bonus, boolean perStarMatch) implements Action {
    }

    record DamageBonus(ModifierTarget target, int amount, boolean perStarMatch) implements Action {
    }

    record StarEffectAmplify(ModifierTarget target, Permille bonus) implements Action {
    }

    record ReduceIncomingDamage(int amount) implements Action {
    }

    record IncomingCritReduction(Permille reduction) implements Action {
    }

    record NegateIncomingStatus(List<StatusType> statuses, int stacks) implements Action {
        public NegateIncomingStatus {
            statuses = List.copyOf(statuses);
        }
    }

    record ReduceIncomingStatus(List<StatusType> statuses, Permille reduction) implements Action {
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

    record Revive(Permille hp) implements Action {
    }
}
