package dev.meowmeta.server.api;

import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Objects;

/** {@code RotateItemRequest} in {@code docs/API_CONTRACT.yaml}. */
public record RotateItemRequest(String itemInstanceId, Integer rotation) {
    public RotateItemRequest {
        new InstanceId(itemInstanceId);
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
