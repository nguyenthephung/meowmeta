package dev.meowmeta.server.run;
import dev.meowmeta.engine.catalog.ItemCode;
import dev.meowmeta.engine.grid.Cell;
import dev.meowmeta.engine.grid.Rotation;
import dev.meowmeta.engine.layout.InstanceId;
import java.util.Objects;
import java.util.UUID;
/** One bag or item a run owns, either placed in the grid or kept in the Storage Box (GDD 2.1). */
public record OwnedPiece(InstanceId id, Kind kind, ItemCode code, Location location) {
    public enum Kind {
        BAG, ITEM
    }
    public sealed interface Location {
        record Grid(Cell anchor, Rotation rotation) implements Location {
            public Grid {
                Objects.requireNonNull(anchor, "anchor");
                Objects.requireNonNull(rotation, "rotation");
            }
        }
        record Storage() implements Location {
        }
    }
    public static InstanceId newInstanceId() {
        return new InstanceId(UUID.randomUUID().toString().replace("-", ""));
    }

    public OwnedPiece {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(kind, "kind");
        Objects.requireNonNull(code, "code");
        Objects.requireNonNull(location, "location");
    }
}
