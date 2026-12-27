package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.HeroHpCurve;
import dev.meowmeta.engine.event.Hp;
/** A run round, 1 to 18 (GDD 1.1). */
public record Round(int value) {
    private static final int FIRST_VALUE = 1;
    private static final int LAST_VALUE = 18;
    public static final Round FIRST = new Round(FIRST_VALUE);
    public Round {
        if (value < FIRST_VALUE || value > LAST_VALUE) {
            throw new IllegalArgumentException("round must be 1..18: " + value);
        }
    }
    public boolean isLast() {
        return value == LAST_VALUE;
    }
    public Round next() {
        return new Round(value + 1);
    }
    /** GDD 1.2: {@code 10 + min(round, 6)} gold at the start of the round. */
    public int roundGold() {
        return 10 + Math.min(value, 6);
    }
    /** GDD 1.1: Max HP of every hero in this round, from the {@code catalog/rules.json} curve. */
    public Hp heroMaxHp(HeroHpCurve curve) {
        return curve.maxHp(value);
    }
}
