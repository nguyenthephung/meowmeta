package dev.meowmeta.engine.catalog;
import java.util.List;
import java.util.Map;
import java.util.Objects;
/** GDD 1.2 round income, free rolls and escalating paid roll cost from {@code catalog/rules.json} {@code economy}. */
public record EconomyRule(RoundGold roundGold, Interest interest, List<StreakTier> streakGold, FreeRoll freeRoll, RollCost rollCost) {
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
    public record RollCost(int base, int step, int cap) {
        public RollCost {
            if (base < 0 || step < 0 || cap < base) {
                throw new IllegalArgumentException("rollCost requires 0 <= base <= cap and step >= 0: " + base + ", " + step + ", " + cap);
            }
        }
    }
    public EconomyRule {
        Objects.requireNonNull(roundGold, "roundGold");
        Objects.requireNonNull(interest, "interest");
        Objects.requireNonNull(freeRoll, "freeRoll");
        Objects.requireNonNull(rollCost, "rollCost");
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
    public int rollCost(int paidShopRolls) {
        if (paidShopRolls < 0) {
            throw new IllegalArgumentException("paidShopRolls must be non-negative: " + paidShopRolls);
        }
        long uncapped = (long) rollCost.base() + (long) paidShopRolls * rollCost.step();
        return (int) Math.min(rollCost.cap(), uncapped);
    }
}
