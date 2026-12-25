package dev.meowmeta.server.api;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import dev.meowmeta.engine.grid.Rotation;
import java.util.Objects;

/** {@code BuyRequest} and its {@code BuyDestination} discriminated on {@code type} in {@code docs/API_CONTRACT.yaml}. */
public record BuyRequest(Integer slotIndex, Destination destination) {
    public BuyRequest {
        ShopSlotIndex.require(slotIndex);
        Objects.requireNonNull(destination, "destination is required");
    }

    @JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
    @JsonSubTypes({
        @JsonSubTypes.Type(value = Destination.Grid.class, name = "GRID"),
        @JsonSubTypes.Type(value = Destination.Storage.class, name = "STORAGE")
    })
    public sealed interface Destination {
        record Grid(RunState.GridPoint anchor, Integer rotation) implements Destination {
            public Grid {
                Objects.requireNonNull(anchor, "anchor is required");
                Objects.requireNonNull(rotation, "rotation is required");
                Rotation.ofDegrees(rotation);
            }

            public Rotation turn() {
                return Rotation.ofDegrees(rotation);
            }
        }

        record Storage() implements Destination {
        }
    }
}
