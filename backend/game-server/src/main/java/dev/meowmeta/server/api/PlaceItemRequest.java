package dev.meowmeta.server.api;

import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Objects;

/** {@code PlaceItemRequest} in {@code docs/API_CONTRACT.yaml}. */
public record PlaceItemRequest(String itemInstanceId, RunState.GridPoint anchor, Integer rotation) {
    public PlaceItemRequest {
        new InstanceId(itemInstanceId);
        Objects.requireNonNull(anchor, "anchor is required");
        Objects.requireNonNull(rotation, "rotation is required");
        Rotation.ofDegrees(rotation);
    }

    public InstanceId id() {
        return new InstanceId(itemInstanceId);
    }

    public Rotation turn() {
        return Rotation.ofDegrees(rotation);
    }
}
