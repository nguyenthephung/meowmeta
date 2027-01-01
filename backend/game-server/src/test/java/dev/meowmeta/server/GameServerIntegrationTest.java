package dev.meowmeta.server;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.web.RunMutationProbe;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "meowmeta.rate-limit.enabled=false")
@Import({TestContainersConfiguration.class, RunMutationProbe.class})
public abstract class GameServerIntegrationTest {
    protected static final String IDEMPOTENCY_KEY = "Idempotency-Key";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    @LocalServerPort
    private int port;
    @Autowired
    protected JdbcClient jdbc;
    protected static String newKey() {
        return UUID.randomUUID().toString();
    }
    protected static JsonNode json(HttpResponse<String> response) {
        return JSON.readTree(response.body());
    }
    protected static String createRunBody(String classCode) {
        return "{\"classCode\":\"" + classCode + "\"}";
    }
    protected HttpResponse<String> post(String path, String idempotencyKey, String body) {
        return post(path, idempotencyKey, body, Map.of());
    }
    protected HttpResponse<String> post(String path, String idempotencyKey, String body, Map<String, String> headers) {
        HttpRequest.Builder request = request(path)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (idempotencyKey != null) {
            request.header(IDEMPOTENCY_KEY, idempotencyKey);
        }
        headers.forEach(request::header);
        return send(request.build());
    }
    protected HttpResponse<String> get(String path) {
        return get(path, Map.of());
    }
    protected HttpResponse<String> get(String path, Map<String, String> headers) {
        HttpRequest.Builder request = request(path).GET();
        headers.forEach(request::header);
        return send(request.build());
    }
    protected String createRun(String classCode) {
        HttpResponse<String> created = post("/api/runs", newKey(), createRunBody(classCode));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created).get("runId").asString();
    }
    protected RunRows rows(String runId) {
        return new RunRows(jdbc, runId);
    }

    protected JsonNode run(String runId) {
        HttpResponse<String> read = get("/api/runs/" + runId);
        assertThat(read.statusCode()).as(read.body()).isEqualTo(200);
        return json(read);
    }

    protected HttpResponse<String> mutate(String runId, String operation, String body) {
        return post("/api/runs/" + runId + "/" + operation, newKey(), body);
    }

    protected JsonNode mutateOk(String runId, String operation, String body) {
        HttpResponse<String> response = mutate(runId, operation, body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        JsonNode state = json(response);
        assertThat(state).isEqualTo(run(runId));
        return state;
    }

    /** Every rejection test: the problem code, and a GET after the request equal byte for byte to the GET before it. */
    protected void assertRejectedUnchanged(String runId, String operation, String body, int status, String code) {
        String before = get("/api/runs/" + runId).body();
        assertProblem(mutate(runId, operation, body), status, code);
        assertThat(get("/api/runs/" + runId).body()).isEqualTo(before);
    }

    protected static List<String> codes(JsonNode entries) {
        return codes(entries, "itemCode");
    }

    protected static List<String> codes(JsonNode entries, String field) {
        List<String> codes = new ArrayList<>();
        entries.forEach(entry -> codes.add(entry.get(field).asString()));
        return codes;
    }

    protected static String instanceOf(JsonNode state, String itemCode) {
        for (JsonNode item : state.get("backpack").get("items")) {
            if (item.get("itemCode").asString().equals(itemCode)) {
                return item.get("itemInstanceId").asString();
            }
        }
        throw new AssertionError(itemCode + " is not in the grid: " + state);
    }

    protected static JsonNode placement(JsonNode state, String collection, String instanceField, String instanceId) {
        for (JsonNode entry : state.get("backpack").get(collection)) {
            if (entry.get(instanceField).asString().equals(instanceId)) {
                return entry;
            }
        }
        throw new AssertionError(instanceId + " is not in backpack." + collection + ": " + state);
    }

    protected long runCount() {
        return jdbc.sql("SELECT count(*) FROM runs").query(Long.class).single();
    }
    protected static void assertProblem(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(
                contentType -> assertThat(contentType).startsWith("application/problem+json"));
        JsonNode problem = json(response);
        assertThat(problem.get("status").asInt()).isEqualTo(status);
        assertThat(problem.get("code").asString()).isEqualTo(code);
        assertThat(problem.hasNonNull("type")).isTrue();
        assertThat(problem.hasNonNull("title")).isTrue();
    }
    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
    }
    private static HttpResponse<String> send(HttpRequest request) {
        try {
            return HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }
}
