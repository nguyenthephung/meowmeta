package dev.meowmeta.engine.architecture.violations;

public final class DoubleDamageFormula {

    private final double critMultiplier = 1.5;

    public double critDamage(int baseDamage) {
        return baseDamage * critMultiplier;
    }
}
