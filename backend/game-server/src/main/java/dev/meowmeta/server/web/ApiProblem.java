package dev.meowmeta.server.web;
import java.util.Objects;
/** A request rejected with a contract {@link ErrorCode}; rendered as RFC 9457 Problem Details. */
public final class ApiProblem extends RuntimeException {
    private static final long serialVersionUID = 1L;
    private final ErrorCode code;
    public ApiProblem(ErrorCode code, String detail) {
        super(detail);
        this.code = Objects.requireNonNull(code, "code");
    }
    public ErrorCode code() {
        return code;
    }
}
