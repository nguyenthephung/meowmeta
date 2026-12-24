package dev.meowmeta.engine.battle;

sealed interface Occasion {
    record Standalone() implements Occasion {
    }

    final class Activation implements Occasion {
        private boolean landed;

        boolean landed() {
            return landed;
        }

        void recordDamage(boolean missed) {
            landed = !missed;
        }
    }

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
