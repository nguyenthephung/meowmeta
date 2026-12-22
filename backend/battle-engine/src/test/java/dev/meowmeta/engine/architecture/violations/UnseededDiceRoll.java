package dev.meowmeta.engine.architecture.violations;

import java.util.Random;

public final class UnseededDiceRoll {

    public int roll() {
        return new Random().nextInt(6);
    }

    public long jitter() {
        return Math.round(Math.random() * 10);
    }
}
