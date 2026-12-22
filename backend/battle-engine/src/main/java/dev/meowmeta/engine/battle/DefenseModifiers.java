package dev.meowmeta.engine.battle;

import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Hero-wide PASSIVE defenses of one side: INCOMING_CRIT_REDUCTION, REDUCE_INCOMING_STATUS and NEGATE_INCOMING_STATUS pools (GDD 6.3). */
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

    private int critReduction;
    private final Map<StatusType, Integer> statusReduction = new EnumMap<>(StatusType.class);
    private final List<NegatePool> negatePools = new ArrayList<>();

    void addCritReduction(int permille) {
        critReduction = Math.addExact(critReduction, permille);
    }

    Permille critReduction() {
        return new Permille((int) Math.min(critReduction, PERMILLE_SCALE));
    }

    void addStatusReduction(List<StatusType> statuses, int permille) {
        statuses.forEach(status -> statusReduction.merge(status, permille, Math::addExact));
    }

    /** Pools are drained in the order they are added, which is the source scan order. */
    void addNegatePool(List<StatusType> statuses, int stacks) {
        negatePools.add(new NegatePool(EnumSet.copyOf(statuses), stacks));
    }

    /** Stacks of an incoming APPLY_STATUS that land: reduced first, then absorbed by the negate pools. */
    int incoming(StatusType status, int stacks) {
        long reduction = Math.min(statusReduction.getOrDefault(status, 0), PERMILLE_SCALE);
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
