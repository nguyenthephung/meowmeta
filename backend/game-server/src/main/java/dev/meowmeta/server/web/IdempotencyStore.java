package dev.meowmeta.server.web;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;
/**
 * GDD 7.3: the Idempotency-Key record lives in Postgres and commits in the same transaction as the mutation, so a
 * replayed key either finds the committed record or re-runs a mutation that never committed.
 */
@Component
public class IdempotencyStore {
    private record StoredResponse(String fingerprint, int status, String body) {
    }
    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;
    private final JsonMapper json;
    IdempotencyStore(JdbcClient jdbc, TransactionTemplate transactions, JsonMapper json) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.json = json;
    }
    /**
     * Runs {@code mutation} once per key. The same key with the same method, path and parsed body replays the stored
     * status and body byte for byte; with anything else it is {@code 409 IDEMPOTENCY_KEY_REUSED}. A failed mutation
     * stores nothing.
     */
    public ResponseEntity<String> execute(
            IdempotencyKey key, HttpServletRequest request, Object requestBody, HttpStatus status, Supplier<?> mutation) {
        return executeSerialized(key, request, requestBody, status, () -> json.writeValueAsString(mutation.get()));
    }
    /** {@link #execute} for a mutation that returns its response body as JSON text, which is stored and returned unchanged. */
    public ResponseEntity<String> executeSerialized(
            IdempotencyKey key, HttpServletRequest request, Object requestBody, HttpStatus status, Supplier<String> serializedMutation) {
        String fingerprint = fingerprint(request, requestBody);
        Optional<StoredResponse> response = transactions.execute(transaction -> {
            Optional<StoredResponse> stored = find(key);
            if (stored.isPresent()) {
                return stored;
            }
            StoredResponse fresh = new StoredResponse(fingerprint, status.value(), serializedMutation.get());
            if (insert(key, fresh)) {
                return Optional.of(fresh);
            }
            transaction.setRollbackOnly();
            return Optional.empty();
        });
        StoredResponse stored = response.or(() -> find(key)).orElseThrow(
                () -> new IllegalStateException("idempotency record " + key.value() + " vanished after a concurrent insert"));
        if (!stored.fingerprint().equals(fingerprint)) {
            throw new ApiProblem(ErrorCode.IDEMPOTENCY_KEY_REUSED,
                    "Idempotency-Key " + key.value() + " was already used for a different request");
        }
        return ResponseEntity.status(stored.status()).contentType(MediaType.APPLICATION_JSON).body(stored.body());
    }
    private Optional<StoredResponse> find(IdempotencyKey key) {
        return jdbc.sql("""
                        SELECT request_fingerprint, response_status, response_body
                        FROM idempotency_records WHERE idempotency_key = ?""")
                .param(key.value())
                .query((row, index) -> new StoredResponse(row.getString(1), row.getInt(2), row.getString(3)))
                .optional();
    }
    private boolean insert(IdempotencyKey key, StoredResponse response) {
        return jdbc.sql("""
                        INSERT INTO idempotency_records (idempotency_key, request_fingerprint, response_status, response_body)
                        VALUES (?, ?, ?, ?) ON CONFLICT (idempotency_key) DO NOTHING""")
                .params(key.value(), response.fingerprint(), response.status(), response.body())
                .update() == 1;
    }
    private String fingerprint(HttpServletRequest request, Object requestBody) {
        String canonical = request.getMethod() + " " + request.getRequestURI() + "\n" + json.writeValueAsString(requestBody);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("every Java platform provides SHA-256", e);
        }
    }
}
