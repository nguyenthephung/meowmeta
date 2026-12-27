package dev.meowmeta.server.run;
import java.util.Objects;
/** GDD 1.2 streaks and the last round income; at most one streak is non-zero. */
public record RunEconomy(int winStreak, int lossStreak, RoundIncome lastIncome) {
    private static final int MAX_STREAK = 18;
    public static final RunEconomy START = new RunEconomy(0, 0, new RoundIncome(0, 0, 0));
    public RunEconomy {
        Objects.requireNonNull(lastIncome, "lastIncome");
        if (winStreak < 0 || winStreak > MAX_STREAK || lossStreak < 0 || lossStreak > MAX_STREAK) {
            throw new IllegalArgumentException("streaks must be 0.." + MAX_STREAK + ": " + winStreak + "/" + lossStreak);
        }
        if (winStreak > 0 && lossStreak > 0) {
            throw new IllegalArgumentException("a run cannot be on a win and a loss streak: " + winStreak + "/" + lossStreak);
        }
    }
    /** GDD 1.2: WIN extends the win streak, LOSS the loss streak, DRAW cuts both. */
    public RunEconomy after(BattleOutcome outcome) {
        return switch (outcome) {
            case WIN -> new RunEconomy(winStreak + 1, 0, lastIncome);
            case LOSS -> new RunEconomy(0, lossStreak + 1, lastIncome);
            case DRAW -> new RunEconomy(0, 0, lastIncome);
        };
    }
    public int streak() {
        return Math.max(winStreak, lossStreak);
    }
    public RunEconomy credited(RoundIncome income) {
        return new RunEconomy(winStreak, lossStreak, income);
    }
}
