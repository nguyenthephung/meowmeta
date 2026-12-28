package dev.meowmeta.server.fixture;
import static org.assertj.core.api.Assertions.assertThat;
import dev.meowmeta.server.GameServerIntegrationTest;
import java.net.http.HttpResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
@ActiveProfiles("e2e")
class FixtureRunIntegrationTest extends GameServerIntegrationTest {
    private static final String FIXTURE_RUNS = "/api/test-fixtures/runs";
    @Test
    void t3_f09_aRound4FixtureStartsInTheRound4ShopAndItsFightOpensTheSubclassPick() {
        JsonNode created = createFixture("{\"classCode\":\"EMO\",\"round\":4,\"trophies\":0,\"hearts\":5}");
        assertThat(created.get("round").asInt()).isEqualTo(4);
        assertThat(created.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(created.get("phase").asString()).isEqualTo("SHOP");
        assertThat(created.get("hearts").asInt()).isEqualTo(5);
        assertThat(created.get("trophies").asInt()).isZero();
        assertThat(created.get("gold").asInt()).isEqualTo(10);
        assertThat(lastIncome(created)).containsExactly(10, 0, 0);
        assertThat(created.has("subclassCode")).isFalse();
        assertThat(codes(created.get("backpack").get("items"))).containsExactly("BANANA_CAT", "MEDICAL_MASK");
        String runId = created.get("runId").asString();
        assertThat(created).isEqualTo(run(runId));
        HttpResponse<String> fought = post("/api/runs/" + runId + "/battles", newKey(), "");
        assertThat(fought.statusCode()).as(fought.body()).isEqualTo(201);
        assertThat(run(runId).get("phase").asString()).isEqualTo("SUBCLASS_SELECT");
    }
    @Test
    void t3_f10_aTenTrophyFixtureStartsInVictoryChoiceOfItsRoundWithTheRelicPlaced() {
        JsonNode created = createFixture("{\"classCode\":\"CHAOS\",\"round\":10,\"trophies\":10,\"hearts\":5,\"subclassCode\":\"DRIFT_KING\"}");
        assertThat(created.get("round").asInt()).isEqualTo(10);
        assertThat(created.get("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(created.get("phase").asString()).isEqualTo("VICTORY_CHOICE");
        assertThat(created.get("trophies").asInt()).isEqualTo(10);
        assertThat(created.get("subclassCode").asString()).isEqualTo("DRIFT_KING");
        assertThat(codes(created.get("backpack").get("items"))).containsOnlyOnce("DRIFT_KING");
        String runId = created.get("runId").asString();
        JsonNode survival = mutateOk(runId, "victory-choice", "{\"choice\":\"SURVIVAL\"}");
        assertThat(survival.get("status").asString()).isEqualTo("SURVIVAL");
        assertThat(survival.get("round").asInt()).isEqualTo(11);
    }
    @Test
    void t3_f09_aFixtureFromTheSubclassRoundOnPlacesTheRelicOfItsSubclass() {
        JsonNode created = createFixture("{\"classCode\":\"EMO\",\"round\":6,\"trophies\":3,\"hearts\":4,\"subclassCode\":\"NIGHT_OWL\"}");
        assertThat(created.get("phase").asString()).isEqualTo("SHOP");
        assertThat(created.get("subclassCode").asString()).isEqualTo("NIGHT_OWL");
        JsonNode relic = placement(created, "items", "itemInstanceId", instanceOf(created, "NIGHT_OWL"));
        assertThat(List.of(relic.get("anchor").get("x").asInt(), relic.get("anchor").get("y").asInt())).containsExactly(7, 3);
    }
    @ParameterizedTest
    @ValueSource(strings = {
        "{\"classCode\":\"EMO\",\"round\":4,\"trophies\":3,\"hearts\":4}",
        "{\"classCode\":\"CHAOS\",\"round\":9,\"trophies\":10,\"hearts\":5,\"subclassCode\":\"DRIFT_KING\"}",
        "{\"classCode\":\"CHAOS\",\"round\":12,\"trophies\":10,\"hearts\":2,\"subclassCode\":\"DRIFT_KING\"}",
        "{\"classCode\":\"CHAOS\",\"round\":18,\"trophies\":10,\"hearts\":5,\"subclassCode\":\"DRIFT_KING\"}",
        "{\"classCode\":\"EMO\",\"round\":5,\"trophies\":0,\"hearts\":5}",
        "{\"classCode\":\"EMO\",\"round\":4,\"trophies\":0,\"hearts\":5,\"subclassCode\":\"NIGHT_OWL\"}",
        "{\"classCode\":\"EMO\",\"round\":12,\"trophies\":11,\"hearts\":5,\"subclassCode\":\"NIGHT_OWL\"}",
        "{\"classCode\":\"EMO\",\"round\":4,\"trophies\":0,\"hearts\":0}",
        "{\"classCode\":\"EMO\",\"round\":19,\"trophies\":0,\"hearts\":5,\"subclassCode\":\"NIGHT_OWL\"}",
        "{\"classCode\":\"EMO\",\"trophies\":0,\"hearts\":5}",
    })
    void t3_aFixtureThatNoRunCouldReachIs400ValidationFailedAndCreatesNothing(String body) {
        long runs = runCount();
        assertProblem(post(FIXTURE_RUNS, newKey(), body), 400, "VALIDATION_FAILED");
        assertThat(runCount()).isEqualTo(runs);
    }
    @Test
    void t3_aFixtureSubclassOfAnotherClassIs422SubclassNotOfferedAndCreatesNothing() {
        long runs = runCount();
        assertProblem(post(FIXTURE_RUNS, newKey(), "{\"classCode\":\"CHAOS\",\"round\":6,\"trophies\":0,\"hearts\":5,\"subclassCode\":\"NIGHT_OWL\"}"),
                422, "SUBCLASS_NOT_OFFERED");
        assertThat(runCount()).isEqualTo(runs);
    }
    @Test
    void t3_gdd7_3_aFixtureRepeatedWithTheSameIdempotencyKeyReturnsTheSameRunAndCreatesOne() {
        String key = newKey();
        String body = "{\"classCode\":\"TECH\",\"round\":3,\"trophies\":1,\"hearts\":5}";
        long runs = runCount();
        HttpResponse<String> first = post(FIXTURE_RUNS, key, body);
        HttpResponse<String> replay = post(FIXTURE_RUNS, key, body);
        assertThat(first.statusCode()).as(first.body()).isEqualTo(201);
        assertThat(replay.statusCode()).isEqualTo(201);
        assertThat(replay.body()).isEqualTo(first.body());
        assertThat(runCount()).isEqualTo(runs + 1);
        assertProblem(post(FIXTURE_RUNS, null, body), 400, "VALIDATION_FAILED");
    }
    private JsonNode createFixture(String body) {
        HttpResponse<String> created = post(FIXTURE_RUNS, newKey(), body);
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return json(created);
    }
    private static List<Integer> lastIncome(JsonNode state) {
        JsonNode income = state.get("economy").get("lastIncome");
        return List.of(income.get("base").asInt(), income.get("interest").asInt(), income.get("streak").asInt());
    }
}
