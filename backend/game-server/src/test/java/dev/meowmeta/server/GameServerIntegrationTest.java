package dev.meowmeta.server;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.web.RunMutationProbe;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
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
        HttpRequest.Builder request = request(path)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (idempotencyKey != null) {
            request.header(IDEMPOTENCY_KEY, idempotencyKey);
        }
        return send(request.build());
    }
    protected HttpResponse<String> get(String path) {
        return send(request(path).GET().build());
    }
    protected String createRun(String classCode) {
        HttpResponse<String> created = post("/api/runs", newKey(), createRunBody(classCode));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created).get("runId").asString();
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
