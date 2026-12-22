package dev.meowmeta.engine.battle;

/** What an effect runs inside; carries the per-occasion state that actions read or write. */
sealed interface Occasion {
    record Standalone() implements Occasion {
    }

    /** One ON_COOLDOWN activation; ON_HIT effects run only after a DAMAGE of this activation landed. */
    final class Activation implements Occasion {
        private boolean landed;

        boolean landed() {
            return landed;
        }

        void recordDamage(boolean missed) {
            landed = !missed;
        }
    }

    /** ON_HIT_TAKEN of one enemy hit; REDUCE_INCOMING_DAMAGE actions add up here. */
    final class HitTaken implements Occasion {
        private int reduction;

        int reduction() {
            return reduction;
        }

        void reduceBy(int amount) {
            reduction = Math.addExact(reduction, amount);
        }
    }
}
