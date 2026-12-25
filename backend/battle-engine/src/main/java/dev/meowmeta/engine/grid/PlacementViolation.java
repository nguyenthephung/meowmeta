package dev.meowmeta.engine.grid;

public enum PlacementViolation {
    OUT_OF_BOUNDS,
    ON_LOCKED_CELL,
    OVERLAP,
    BAG_OVERLAP,
    BAG_NOT_EMPTY
}
