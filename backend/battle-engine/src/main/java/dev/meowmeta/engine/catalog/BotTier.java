package dev.meowmeta.engine.catalog;

/** Round band a {@code bots.json} template serves: EARLY Rounds 1-4, MID 5-10, LATE 11-18. */
public enum BotTier {
    EARLY(1, 4),
    MID(5, 10),
    LATE(11, 18);
    private final int firstRound;
    private final int lastRound;
    BotTier(int firstRound, int lastRound) {
        this.firstRound = firstRound;
        this.lastRound = lastRound;
    }

    public static BotTier forRound(int round) {
        for (BotTier tier : values()) {
            if (round >= tier.firstRound && round <= tier.lastRound) {
                return tier;
            }
        }
        throw new IllegalArgumentException("round must be 1..18: " + round);
    }
}
