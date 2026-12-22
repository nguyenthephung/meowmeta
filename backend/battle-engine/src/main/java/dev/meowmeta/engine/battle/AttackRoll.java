package dev.meowmeta.engine.battle;

/** Outcome of the GDD 6.1 accuracy, crit and damage draws of one attack, before DivineShield and Block. */
public sealed interface AttackRoll {
    int rawDamage();

    boolean isCrit();

    int dealtDamage();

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
        public int dealtDamage() {
            return 0;
        }
    }

    record Hit(int rawDamage, boolean isCrit) implements AttackRoll {
        public Hit {
            if (rawDamage < 0) {
                throw new IllegalArgumentException("rawDamage must be non-negative: " + rawDamage);
            }
        }

        @Override
        public int dealtDamage() {
            return isCrit ? rawDamage * 3 / 2 : rawDamage;
        }
    }
}
