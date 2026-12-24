package dev.meowmeta.engine.catalog;

import java.io.Serial;

public final class CatalogException extends RuntimeException {
    @Serial
    private static final long serialVersionUID = 1L;

    public CatalogException(String location, String reason) {
        super(location + ": " + reason);
    }

    public CatalogException(String location, String reason, Throwable cause) {
        super(location + ": " + reason, cause);
    }
}
