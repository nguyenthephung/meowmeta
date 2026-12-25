package dev.meowmeta.server.api;
import dev.meowmeta.engine.catalog.ClassCode;
import java.util.Objects;
/** {@code CreateRunRequest} in {@code docs/API_CONTRACT.yaml}. */
public record CreateRunRequest(ClassCode classCode) {
    public CreateRunRequest {
        Objects.requireNonNull(classCode, "classCode is required");
    }
}
