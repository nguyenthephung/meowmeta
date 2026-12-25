package dev.meowmeta.server.api;

import dev.meowmeta.engine.layout.InstanceId;

/** {@code StoreItemRequest} in {@code docs/API_CONTRACT.yaml}. */
public record StoreItemRequest(String itemInstanceId) {
    public StoreItemRequest {
        new InstanceId(itemInstanceId);
    }

    public InstanceId id() {
        return new InstanceId(itemInstanceId);
    }
}
