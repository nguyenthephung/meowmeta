package dev.meowmeta.engine.battle;

sealed interface Occasion {
    record Standalone() implements Occasion {
    }

    final class Activation implements Occasion {
        private final boolean retriggered;
        private boolean landed;

        Activation(boolean retriggered) {
            this.retriggered = retriggered;
        }

        boolean retriggered() {
            return retriggered;
        }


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
