package dev.meowmeta.server.api;

import dev.meowmeta.engine.craft.IngredientPair;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Objects;

/** {@code CraftingLockRequest} in {@code docs/API_CONTRACT.yaml}. */
public record CraftingLockRequest(String primaryInstanceId, String secondaryInstanceId, Boolean locked) {
    public CraftingLockRequest {
        new InstanceId(primaryInstanceId);
        new InstanceId(secondaryInstanceId);
        Objects.requireNonNull(locked, "locked is required");
    }

    public IngredientPair pair() {
        return new IngredientPair(new InstanceId(primaryInstanceId), new InstanceId(secondaryInstanceId));
    }
}
