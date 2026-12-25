package dev.meowmeta.server.api;

import java.util.Objects;

/** {@code ReserveRequest} in {@code docs/API_CONTRACT.yaml}. */
public record ReserveRequest(Integer slotIndex, Boolean reserved) {
    public ReserveRequest {
        ShopSlotIndex.require(slotIndex);
        Objects.requireNonNull(reserved, "reserved is required");
    }
}
