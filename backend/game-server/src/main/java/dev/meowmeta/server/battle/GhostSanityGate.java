package dev.meowmeta.server.battle;

import dev.meowmeta.engine.catalog.Item;
import dev.meowmeta.server.catalog.GameCatalog;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Component;

/** Filters empty or under-built boards out of the matchmaking ghost pool (GDD 7.3). */
@Component
class GhostSanityGate {
    static final int MIN_GRID_ITEMS = 2;
    private static final int BASE_MIN_GOLD = 6;
    private static final int GOLD_PER_ROUND = 3;
    private static final int MAX_MIN_GOLD = 42;

    private final GameCatalog catalog;

    GhostSanityGate(GameCatalog catalog) {
        this.catalog = Objects.requireNonNull(catalog, "catalog");
    }

    static int minCatalogValue(Round round) {
        Objects.requireNonNull(round, "round");
        return Math.min(BASE_MIN_GOLD + GOLD_PER_ROUND * (round.value() - 1), MAX_MIN_GOLD);
    }

    boolean accepts(GhostSnapshot ghost) {
        Objects.requireNonNull(ghost, "ghost");
        return accepts(ghost.round(), ghost.pieces());
    }

    boolean accepts(Round round, List<OwnedPiece> pieces) {
        Objects.requireNonNull(round, "round");
        Objects.requireNonNull(pieces, "pieces");
        int itemCount = 0;
        int totalPrice = 0;
        for (OwnedPiece piece : pieces) {
            if (piece.kind() == OwnedPiece.Kind.ITEM && piece.location() instanceof OwnedPiece.Location.Grid) {
                itemCount++;
                Item item = catalog.item(piece.code())
                        .orElseThrow(() -> new IllegalStateException("grid item code is not in the catalog: " + piece.code()));
                totalPrice += item.price();
            }
        }
        return itemCount >= MIN_GRID_ITEMS && totalPrice >= minCatalogValue(round);
    }
}
