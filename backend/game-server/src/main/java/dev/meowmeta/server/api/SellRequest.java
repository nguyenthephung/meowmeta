package dev.meowmeta.server.api;

import dev.meowmeta.engine.layout.InstanceId;

/** {@code SellRequest} in {@code docs/API_CONTRACT.yaml}. */
public record SellRequest(String instanceId) {
    public SellRequest {
        new InstanceId(instanceId);
    }

    public InstanceId id() {
        return new InstanceId(instanceId);
    }
}
