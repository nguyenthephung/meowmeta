package dev.meowmeta.server.battle;

import dev.meowmeta.engine.catalog.ClassCode;
import dev.meowmeta.server.run.OwnedPiece;
import dev.meowmeta.server.run.Round;
import dev.meowmeta.server.run.RunId;
import dev.meowmeta.server.run.RunSnapshot;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** GDD 1.3: the grid of a run or seeded bot at FIGHT, with its trophies before that battle's result and its gold after {@code SHOP_END}. */
record GhostSnapshot(
        Origin origin,
        String balanceVersion,
        ClassCode classCode,
        Round round,
        int trophies,
        int gold,
        List<OwnedPiece> pieces) {
    static final String DEFAULT_BALANCE_VERSION = "6.5";

    enum Source {
        PLAYER, SEED_BOT
    }

    sealed interface Origin {
        record Player(RunId runId) implements Origin {
            public Player {
                Objects.requireNonNull(runId, "runId");
            }
        }

        record SeedBot(String seedKey) implements Origin {
            public SeedBot {
                Objects.requireNonNull(seedKey, "seedKey");
                if (seedKey.isBlank()) {
                    throw new IllegalArgumentException("seedKey must not be blank");
                }
            }
        }
    }

    GhostSnapshot {
        Objects.requireNonNull(origin, "origin");
        Objects.requireNonNull(balanceVersion, "balanceVersion");
        if (balanceVersion.isBlank()) {
            throw new IllegalArgumentException("balanceVersion must not be blank");
        }
        Objects.requireNonNull(classCode, "classCode");
        Objects.requireNonNull(round, "round");
        if (trophies < 0) {
            throw new IllegalArgumentException("trophies must be non-negative: " + trophies);
        }
        if (gold < 0) {
            throw new IllegalArgumentException("gold must be non-negative: " + gold);
        }
        pieces = List.copyOf(pieces);
        if (pieces.stream().anyMatch(piece -> !(piece.location() instanceof OwnedPiece.Location.Grid))) {
            throw new IllegalArgumentException("a ghost snapshot holds grid pieces only: " + pieces);
        }
    }

    GhostSnapshot(RunId runId, ClassCode classCode, Round round, int trophies, int gold, List<OwnedPiece> pieces) {
        this(new Origin.Player(runId), DEFAULT_BALANCE_VERSION, classCode, round, trophies, gold, pieces);
    }

    Source source() {
        return switch (origin) {
            case Origin.Player ignored -> Source.PLAYER;
            case Origin.SeedBot ignored -> Source.SEED_BOT;
        };
    }

    Optional<RunId> runId() {
        return switch (origin) {
            case Origin.Player player -> Optional.of(player.runId());
            case Origin.SeedBot ignored -> Optional.empty();
        };
    }

    Optional<String> seedKey() {
        return switch (origin) {
            case Origin.Player ignored -> Optional.empty();
            case Origin.SeedBot seedBot -> Optional.of(seedBot.seedKey());
        };
    }

    static GhostSnapshot of(RunSnapshot snapshot, String balanceVersion) {
        return new GhostSnapshot(
                new Origin.Player(snapshot.run().runId()),
                balanceVersion,
                snapshot.run().classCode(),
                snapshot.run().round(),
                snapshot.run().trophies(),
                snapshot.run().gold(),
                snapshot.inventory().stream()
                        .filter(piece -> piece.location() instanceof OwnedPiece.Location.Grid)
                        .toList());
    }

    static GhostSnapshot seedBot(
            String seedKey,
            String balanceVersion,
            ClassCode classCode,
            Round round,
            int trophies,
            int gold,
            List<OwnedPiece> pieces) {
        return new GhostSnapshot(
                new Origin.SeedBot(seedKey),
                balanceVersion,
                classCode,
                round,
                trophies,
                gold,
                pieces);
    }
}
