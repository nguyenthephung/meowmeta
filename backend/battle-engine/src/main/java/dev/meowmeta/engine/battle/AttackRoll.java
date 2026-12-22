package dev.meowmeta.engine.battle;

/** Outcome of the GDD 6.1 accuracy, crit and damage draws of one attack, before DivineShield and Block. */
public sealed interface AttackRoll {
    int rawDamage();

    boolean isCrit();

    int dealtDamage();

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
        public int dealtDamage() {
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
        public int dealtDamage() {
            return isCrit ? Math.multiplyExact(rawDamage, 3) / 2 : rawDamage;
        }

        @Override
        public AttackRoll withFlatBonus(int bonus) {
            return new Hit(Math.addExact(rawDamage, bonus), isCrit);
        }
    }
}
