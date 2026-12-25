package dev.meowmeta.server.api;
import dev.meowmeta.server.run.BattleOutcome;
import dev.meowmeta.server.run.RunStatus;
import java.util.List;
import java.util.Objects;
import tools.jackson.databind.JsonNode;
public record BattleReplay(
        String battleId,
        String runId,
        int round,
        String seed,
        Opponent opponent,
        JsonNode events,
        JsonNode summary,
        List<CraftResult> crafted,
        BattleOutcome outcome,
        int trophyDelta,
        int heartsRemaining,
        RunStatus runStatus) {
    public BattleReplay {
        Objects.requireNonNull(battleId, "battleId");
        Objects.requireNonNull(events, "events");
        Objects.requireNonNull(summary, "summary");
        Objects.requireNonNull(outcome, "outcome");
        Objects.requireNonNull(runStatus, "runStatus");
        crafted = List.copyOf(crafted);
    }
    public record Opponent(Kind kind, String classCode) {
        public enum Kind {
            GHOST, BOT
        }
        public Opponent {
            Objects.requireNonNull(kind, "kind");
        }
    }
    public record CraftResult(String recipeCode, String resultInstanceId, String resultItemCode, PlacedIn placedIn) {
        public enum PlacedIn {
            GRID, STORAGE
        }
        public CraftResult {
            Objects.requireNonNull(placedIn, "placedIn");
        }
    }
}
