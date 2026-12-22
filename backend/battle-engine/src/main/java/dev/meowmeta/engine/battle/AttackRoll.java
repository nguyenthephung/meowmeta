package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Permille;

/** Outcome of the GDD 6.1 accuracy, crit and damage draws of one attack, before DivineShield and Block. */
public sealed interface AttackRoll {
    long CRIT_PERMILLE = 1_500;
    long PERMILLE_SCALE = 1_000;

    int rawDamage();

    boolean isCrit();

    /** GDD 6.3 step 3: a crit deals {@code floor(floor(rawDamage x 1500 / 1000) x (1000 - critReduction) / 1000)}. */
    int dealtDamage(Permille critReduction);

    /** Adds flat damage such as EMPOWER to {@code rawDamage} before Crit (GDD 6.1); a miss stays a miss. */
    AttackRoll withFlatBonus(int bonus);

    record Miss() implements AttackRoll {
        @Override
        public int rawDamage() {
            return 0;
        }

        @Override
        public boolean isCrit() {
            return false;
        }

        @Override
        public int dealtDamage(Permille critReduction) {
            return 0;
        }

        @Override
        public AttackRoll withFlatBonus(int bonus) {
            return this;
        }
    }

    record Hit(int rawDamage, boolean isCrit) implements AttackRoll {
        public Hit {
            if (rawDamage < 0) {
                throw new IllegalArgumentException("rawDamage must be non-negative: " + rawDamage);
            }
        }

        @Override
        public int dealtDamage(Permille critReduction) {
            if (!isCrit) {
                return rawDamage;
            }
            long critDamage = (long) rawDamage * CRIT_PERMILLE / PERMILLE_SCALE;
            return Math.toIntExact(critDamage * (PERMILLE_SCALE - critReduction.value()) / PERMILLE_SCALE);
        }

        @Override
        public AttackRoll withFlatBonus(int bonus) {
            return new Hit(Math.addExact(rawDamage, bonus), isCrit);
        }
    }
}
