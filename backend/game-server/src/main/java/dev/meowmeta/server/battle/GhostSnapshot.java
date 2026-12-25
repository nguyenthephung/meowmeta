package dev.meowmeta.server.battle;
import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSnapshot;
import java.util.List;
import java.util.Objects;
record GhostSnapshot(RunId runId, ClassCode classCode, Round round, List<OwnedPiece> pieces) {
    GhostSnapshot {
        Objects.requireNonNull(runId, "runId");
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(round, "round");
        pieces = List.copyOf(pieces);
        if (pieces.stream().anyMatch(piece -> !(piece.location() instanceof OwnedPiece.Location.Grid))) {
            throw new IllegalArgumentException("a ghost snapshot holds grid pieces only: " + pieces);
        }
    }
    static GhostSnapshot of(RunSnapshot snapshot) {
        return new GhostSnapshot(snapshot.run().runId(), snapshot.run().classCode(), snapshot.run().round(), snapshot.inventory().stream()
                .filter(piece -> piece.location() instanceof OwnedPiece.Location.Grid)
                .toList());
    }
}
