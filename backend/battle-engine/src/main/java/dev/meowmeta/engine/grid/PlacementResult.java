package dev.meowmeta.engine.grid;

public sealed interface PlacementResult {
    record Placed(Backpack backpack) implements PlacementResult {
    }

    record Rejected(PlacementViolation violation) implements PlacementResult {
    }
}
