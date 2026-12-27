package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.event.Hp;

/** GDD 1.1 from {@code catalog/rules.json}: Max HP of every hero in Round r is {@code base + (r - 1) x perRound}. */
public record HeroHpCurve(int base, int perRound) {
    public HeroHpCurve {
        if (base < 1) {
            throw new IllegalArgumentException("heroHp.base must be positive: " + base);
        }
        if (perRound < 0) {
            throw new IllegalArgumentException("heroHp.perRound must be non-negative: " + perRound);
        }
    }

    public Hp maxHp(int round) {
        if (round < 1) {
            throw new IllegalArgumentException("rounds start at 1: " + round);
        }
        return new Hp(Math.addExact(base, Math.multiplyExact(round - 1, perRound)));
    }
}
