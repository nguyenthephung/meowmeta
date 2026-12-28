package dev.meowmeta.server.api;
import java.util.Objects;
import tools.jackson.databind.JsonNode;
/** {@code PublicReplay} in {@code docs/API_CONTRACT.yaml}: a stored {@link BattleReplay} without any field that names its run. */
public record PublicReplay(String battleId, int round, String seed, BattleReplay.Opponent opponent, JsonNode events, JsonNode summary) {
    public PublicReplay {
        Objects.requireNonNull(battleId, "battleId");
        Objects.requireNonNull(opponent, "opponent");
        Objects.requireNonNull(events, "events");
        Objects.requireNonNull(summary, "summary");
    }
    public static PublicReplay of(BattleReplay replay) {
        return new PublicReplay(replay.battleId(), replay.round(), replay.seed(), replay.opponent(), replay.events(), replay.summary());
    }
}
