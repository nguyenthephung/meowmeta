package dev.meowmeta.server.api;
import dev.meowmeta.engine.catalog.SubclassCode;
/** {@code ChooseSubclassRequest} in {@code docs/API_CONTRACT.yaml}. */
public record ChooseSubclassRequest(String subclassCode) {
    public ChooseSubclassRequest {
        new SubclassCode(subclassCode);
    }
    public SubclassCode code() {
        return new SubclassCode(subclassCode);
    }
}
