package dev.meowmeta.server.api;
import java.util.Objects;
/** {@code VictoryChoiceRequest} in {@code docs/API_CONTRACT.yaml}. */
public record VictoryChoiceRequest(Choice choice) {
    public enum Choice {
        STOP, SURVIVAL
    }
    public VictoryChoiceRequest {
        Objects.requireNonNull(choice, "choice is required");
    }
}
