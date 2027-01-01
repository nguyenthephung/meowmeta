package dev.meowmeta.server.web;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
/** {@code ErrorCode} in {@code docs/API_CONTRACT.yaml}, each with the response status the contract gives it. */
public enum ErrorCode {
    VALIDATION_FAILED(HttpStatus.BAD_REQUEST),
    FORBIDDEN(HttpStatus.FORBIDDEN),
    NOT_FOUND(HttpStatus.NOT_FOUND),
    RUN_LOCKED(HttpStatus.CONFLICT),
    IDEMPOTENCY_KEY_REUSED(HttpStatus.CONFLICT),
    WRONG_PHASE(HttpStatus.UNPROCESSABLE_CONTENT),
    NOT_ENOUGH_GOLD(HttpStatus.UNPROCESSABLE_CONTENT),
    SHOP_SLOT_EMPTY(HttpStatus.UNPROCESSABLE_CONTENT),
    PLACEMENT_OUT_OF_BOUNDS(HttpStatus.UNPROCESSABLE_CONTENT),
    PLACEMENT_ON_LOCKED_CELL(HttpStatus.UNPROCESSABLE_CONTENT),
    PLACEMENT_OVERLAPS_MULTIPLE(HttpStatus.UNPROCESSABLE_CONTENT),
    PLACEMENT_OVERLAPS_BAG(HttpStatus.UNPROCESSABLE_CONTENT),
    STORAGE_FULL(HttpStatus.UNPROCESSABLE_CONTENT),
    BAG_NOT_EMPTY(HttpStatus.UNPROCESSABLE_CONTENT),
    NOT_SELLABLE(HttpStatus.UNPROCESSABLE_CONTENT),
    NOT_MOVABLE(HttpStatus.UNPROCESSABLE_CONTENT),
    RECIPE_LINK_NOT_FOUND(HttpStatus.UNPROCESSABLE_CONTENT),
    SUBCLASS_NOT_OFFERED(HttpStatus.UNPROCESSABLE_CONTENT),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS);
    private final HttpStatus status;
    ErrorCode(HttpStatus status) {
        this.status = status;
    }
    public HttpStatus status() {
        return status;
    }
    /** Spring MVC rejects requests before our handlers run: map 403/404/429 to their contract codes, any other 4xx to malformed input. */
    static ErrorCode ofFrameworkRejection(HttpStatusCode status) {
        int value = status.value();
        if (value == HttpStatus.NOT_FOUND.value()) {
            return NOT_FOUND;
        }
        if (value == HttpStatus.FORBIDDEN.value()) {
            return FORBIDDEN;
        }
        if (value == HttpStatus.TOO_MANY_REQUESTS.value()) {
            return RATE_LIMITED;
        }
        return VALIDATION_FAILED;
    }
}
