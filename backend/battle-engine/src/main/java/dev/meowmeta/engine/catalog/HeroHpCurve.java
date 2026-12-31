package dev.meowmeta.engine.catalog;

import dev.meowmeta.engine.event.Hp;

/**
 * GDD 1.1 from {@code catalog/rules.json}: Two-slope Max HP of every hero in Round r is
 * {@code base + min(r - 1, earlyRounds) x earlyPerRound + max(0, r - 1 - earlyRounds) x latePerRound}.
 */
public record HeroHpCurve(int base, int earlyRounds, int earlyPerRound, int latePerRound) {
    public HeroHpCurve {
        if (base < 1) {
            throw new IllegalArgumentException("heroHp.base must be positive: " + base);
        }
        if (earlyRounds < 0 || earlyRounds > 17) {
            throw new IllegalArgumentException("heroHp.earlyRounds must be between 0 and 17: " + earlyRounds);
        }
        if (earlyPerRound < 0) {
            throw new IllegalArgumentException("heroHp.earlyPerRound must be non-negative: " + earlyPerRound);
        }
        if (latePerRound < 0) {
            throw new IllegalArgumentException("heroHp.latePerRound must be non-negative: " + latePerRound);
        }
    }

    public Hp maxHp(int round) {
        if (round < 1) {
            throw new IllegalArgumentException("rounds start at 1: " + round);
        }
        int elapsed = round - 1;
        int early = Math.min(elapsed, earlyRounds);
        int late = Math.max(0, elapsed - earlyRounds);
        int total = Math.addExact(base, Math.addExact(Math.multiplyExact(early, earlyPerRound), Math.multiplyExact(late, latePerRound)));
        return new Hp(total);
    }
}
