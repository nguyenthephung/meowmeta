package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class DefenseModifiers {
    private static final long PERMILLE_SCALE = 1_000;

    private static final class NegatePool {
        private final Set<StatusType> statuses;
        private int remaining;

        private NegatePool(Set<StatusType> statuses, int remaining) {
            this.statuses = statuses;
            this.remaining = remaining;
        }
    }

    private Permille critReduction = new Permille(0);
    private Permille fatigueReduction = new Permille(0);
    private final Map<StatusType, Permille> statusReduction = new EnumMap<>(StatusType.class);
    private final List<NegatePool> negatePools = new ArrayList<>();

    void addCritReduction(Permille reduction) {
        critReduction = critReduction.plus(reduction);
    }

    Permille critReduction() {
        return new Permille((int) Math.min(critReduction.value(), PERMILLE_SCALE));
    }

    void addStatusReduction(List<StatusType> statuses, Permille reduction) {
        statuses.forEach(status -> statusReduction.merge(status, reduction, Permille::plus));
    }

    void addNegatePool(List<StatusType> statuses, int stacks) {
        negatePools.add(new NegatePool(EnumSet.copyOf(statuses), stacks));
    }

    void addFatigueReduction(Permille reduction) {
        fatigueReduction = fatigueReduction.plus(reduction);
    }

    /** GDD 6.1 step 5: {@code floor(base x (1000 - R) / 1000)} with {@code R} the summed {@code FATIGUE_DAMAGE_REDUCTION} clamped to 1000. */
    int fatigueDamage(int base) {
        long kept = PERMILLE_SCALE - Math.min(fatigueReduction.value(), PERMILLE_SCALE);
        return (int) (base * kept / PERMILLE_SCALE);
    }

    int landingStacks(StatusType status, int stacks) {
        long reduction = Math.min(statusReduction.getOrDefault(status, new Permille(0)).value(), PERMILLE_SCALE);
        int landing = (int) ((long) stacks * (PERMILLE_SCALE - reduction) / PERMILLE_SCALE);
        for (NegatePool pool : negatePools) {
            if (pool.statuses.contains(status)) {
                int absorbed = Math.min(pool.remaining, landing);
                pool.remaining -= absorbed;
                landing -= absorbed;
            }
        }
        return landing;
    }
}
