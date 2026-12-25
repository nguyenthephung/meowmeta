package dev.meowmeta.server.api;
import java.util.List;
import java.util.Objects;
import tools.jackson.databind.JsonNode;
/**
 * {@code BattleReplay} in {@code docs/API_CONTRACT.yaml}. {@code events} is the engine's {@code BattleEvent} JSON as
 * written by {@code BattleEventJson}, and {@code summary} is the {@code combatStatsSummary} of its {@code BattleEnded}.
 */
public record BattleReplay(
        String battleId,
        String runId,
        int round,
        String seed,
        Opponent opponent,
        JsonNode events,
        JsonNode summary,
        List<CraftResult> crafted,
        String outcome,
        int trophyDelta,
        int heartsRemaining,
        String runStatus) {
    public BattleReplay {
        Objects.requireNonNull(battleId, "battleId");
        Objects.requireNonNull(events, "events");
        Objects.requireNonNull(summary, "summary");
        crafted = List.copyOf(crafted);
    }
    /** {@code subclassCode} and {@code displayName} are optional and stay absent until Phase 5 adds subclasses. */
    public record Opponent(String kind, String classCode) {
    }
    public record CraftResult(String recipeCode, String resultInstanceId, String resultItemCode, String placedIn) {
    }
}
