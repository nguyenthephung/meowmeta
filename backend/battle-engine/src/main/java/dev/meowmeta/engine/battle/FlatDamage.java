package dev.meowmeta.engine.battle;

record FlatDamage(int value) {
    static final FlatDamage NONE = new FlatDamage(0);

    FlatDamage {
        if (value < 0) {
            throw new IllegalArgumentException("FlatDamage must be non-negative: " + value);
        }
    }

    FlatDamage plus(FlatDamage other) {
        return new FlatDamage(Math.addExact(value, other.value));
    }
}
