package dev.meowmeta.engine.catalog;

/** A guard on an effect; one variant per {@code Condition} branch of {@code catalog/schema/effect.schema.json}. */
public sealed interface Condition {
    record HpBelow(Permille threshold) implements Condition {
    }

    record EnemyHasStatus(StatusType status, int atLeast) implements Condition {
    }

    record EnemyDebuffCountAtLeast(int count) implements Condition {
    }

    record EveryNthTrigger(int n) implements Condition {
    }

    record Chance(Permille chance) implements Condition {
    }

    record BagItemCountAtLeast(int count) implements Condition {
    }

    record StarTargetCountAtLeast(int count) implements Condition {
    }
}
