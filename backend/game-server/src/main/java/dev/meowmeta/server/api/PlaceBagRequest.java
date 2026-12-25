package dev.meowmeta.server.api;

import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Objects;

/** {@code PlaceBagRequest} in {@code docs/API_CONTRACT.yaml}. */
public record PlaceBagRequest(String bagInstanceId, RunState.GridPoint anchor, Integer rotation) {
    public PlaceBagRequest {
        new InstanceId(bagInstanceId);
        Objects.requireNonNull(anchor, "anchor is required");
        Objects.requireNonNull(rotation, "rotation is required");
        Rotation.ofDegrees(rotation);
    }

    public InstanceId id() {
        return new InstanceId(bagInstanceId);
    }

    public Rotation turn() {
        return Rotation.ofDegrees(rotation);
    }
}
