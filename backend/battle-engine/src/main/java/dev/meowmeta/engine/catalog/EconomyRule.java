package dev.meowmeta.engine.catalog;
import java.util.List;
import java.util.Map;
/** GDD 1.2 round income and free rolls from {@code catalog/rules.json} {@code economy}. */
public record EconomyRule(RoundGold roundGold, Interest interest, List<StreakTier> streakGold, FreeRoll freeRoll) {
    public record RoundGold(int base, int roundCap) {
    }
    public record Interest(int goldPerStep, int cap, Map<ClassCode, Integer> classCap) {
        public Interest {
            classCap = Map.copyOf(classCap);
        }
    }
    public record StreakTier(int minStreak, int gold) {
    }
    public record FreeRoll(int minLossStreak) {
    }
    public EconomyRule {
        streakGold = List.copyOf(streakGold);
        for (int index = 1; index < streakGold.size(); index++) {
            if (streakGold.get(index).minStreak() <= streakGold.get(index - 1).minStreak()) {
                throw new IllegalArgumentException("streakGold minStreak must strictly increase: " + streakGold);
            }
        }
    }
    public int baseGold(int round) {
        return roundGold.base() + Math.min(round, roundGold.roundCap());
    }
    /** {@code heldGold} is the gold held once the previous Round's battle result is recorded. */
    public int interestGold(ClassCode classCode, int heldGold) {
        return Math.min(heldGold / interest.goldPerStep(), interest.classCap().getOrDefault(classCode, interest.cap()));
    }
    public int streakGold(int streak) {
        int gold = 0;
        for (StreakTier tier : streakGold) {
            if (tier.minStreak() <= streak) {
                gold = tier.gold();
            }
        }
        return gold;
    }
    public int freeRolls(int lossStreak) {
        return lossStreak >= freeRoll.minLossStreak() ? 1 : 0;
    }
}
