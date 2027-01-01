package io.github.alessiopalomba.ghisa.controller.profile;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Injuries and the entry summary (ADR 0017) end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class InjuryControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Europe/Rome"));

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyTables() {
        jdbc.sql("DELETE FROM plan_phase").update();
        jdbc.sql("DELETE FROM training_plan").update();
        jdbc.sql("DELETE FROM injury").update();
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
    }

    private static String body(String area, String status, String estimate, String source, String started) {
        return "{\"bodyArea\": \"" + area + "\", \"kind\": \"TENDON\", \"status\": \"" + status
                + "\", \"muscleGroups\": [\"shoulders\"], \"startedOn\": \"" + started + "\""
                + estimate(estimate, source)
                + "}";
    }

    private static String estimate(String days, String source) {
        return days == null ? "" : ", \"estimatedRecoveryDays\": " + days + ", \"estimateSource\": \"" + source + "\"";
    }

    /** A full body with every optional piece the caller wants to change. */
    private static String raw(String area, String description, String condition, String muscles, String days) {
        return "{\"bodyArea\": \"" + area + "\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", \"description\": \""
                + description
                + "\", \"currentCondition\": \"" + condition + "\", \"muscleGroups\": [" + muscles
                + "], \"startedOn\": \""
                + TODAY + "\""
                + (days == null ? "" : ", \"estimatedRecoveryDays\": " + days + ", \"estimateSource\": \"DOCTOR\"")
                + "}";
    }

    private static String muscles(int count) {
        return java.util.stream.IntStream.range(0, count)
                .mapToObj(i -> "\"mu" + (char) ('a' + i) + "\"")
                .collect(java.util.stream.Collectors.joining(", "));
    }

    private int post(String json) throws Exception {
        return send("POST", "/api/injuries", json).statusCode();
    }

    @Test
    void everyFieldIsStoredAndReturned() throws Exception {
        JsonNode injury = JSON.readTree(send(
                        "POST",
                        "/api/injuries",
                        raw("  polso  ", "  distorsione ", "gonfio la sera", "\"forearms\", \"biceps\"", "9"))
                .body());

        assertThat(injury.path("bodyArea").asString()).isEqualTo("polso");
        assertThat(injury.path("kind").asString()).isEqualTo("MUSCLE");
        assertThat(injury.path("description").asString()).isEqualTo("distorsione");
        assertThat(injury.path("currentCondition").asString()).isEqualTo("gonfio la sera");
        assertThat(injury.path("status").asString()).isEqualTo("ACTIVE");
        assertThat(injury.path("muscleGroups")).hasSize(2);
        assertThat(injury.path("startedOn").asString()).isEqualTo(TODAY.toString());
        assertThat(injury.path("estimateSetOn").asString()).isEqualTo(TODAY.toString());
        assertThat(injury.path("resolvedOn").isNull()).isTrue();
        JsonNode blank = JSON.readTree(send("POST", "/api/injuries", raw("caviglia", " ", "", "", null))
                .body());
        assertThat(blank.path("description").isNull()).isTrue();
        assertThat(blank.path("currentCondition").isNull()).isTrue();
        assertThat(blank.path("muscleGroups")).isEmpty();
    }

    @Test
    void theLimitsThemselvesAreAcceptedAndOneBeyondIsRefused() throws Exception {
        assertThat(post(raw("x".repeat(80), "", "", "", null))).as("area 80").isEqualTo(201);
        assertThat(post(raw("a", "d".repeat(1000), "", "", null)))
                .as("description 1000")
                .isEqualTo(201);
        assertThat(post(raw("a", "", "c".repeat(1000), "", null)))
                .as("condition 1000")
                .isEqualTo(201);
        assertThat(post(raw("a", "", "", muscles(10), null))).as("10 muscles").isEqualTo(201);
        assertThat(post(raw("a", "", "", "", "1"))).as("1 day").isEqualTo(201);
        assertThat(post(raw("a", "", "", "", "730"))).as("730 days").isEqualTo(201);
        assertThat(post(raw("a", "d".repeat(1001), "", "", null)))
                .as("description 1001")
                .isEqualTo(400);
        assertThat(post(raw("a", "", "c".repeat(1001), "", null)))
                .as("condition 1001")
                .isEqualTo(400);
        assertThat(post(raw("a", "", "", muscles(11), null))).as("11 muscles").isEqualTo(400);
        assertThat(JSON.readTree(send("GET", "/api/injuries", null).body())).hasSize(6);
    }

    @Test
    void aBodyWithoutARequiredFieldIsRefused() throws Exception {
        String day = "\"startedOn\": \"" + TODAY + "\"";
        assertThat(post("{\"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", \"muscleGroups\": [], " + day + "}"))
                .as("area")
                .isEqualTo(400);
        assertThat(post("{\"bodyArea\": \"a\", \"status\": \"ACTIVE\", \"muscleGroups\": [], " + day + "}"))
                .as("kind")
                .isEqualTo(400);
        assertThat(post("{\"bodyArea\": \"a\", \"kind\": \"MUSCLE\", \"muscleGroups\": [], " + day + "}"))
                .as("status")
                .isEqualTo(400);
        assertThat(post("{\"bodyArea\": \"a\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", \"muscleGroups\": []}"))
                .as("start day")
                .isEqualTo(400);
        assertThat(post("{\"bodyArea\": \"a\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", " + day + "}"))
                .as("muscle list")
                .isEqualTo(400);
        assertThat(JSON.readTree(send("GET", "/api/injuries", null).body())).isEmpty();
    }

    @Test
    void anInjuryIsCreatedListedAndShowsWhenTheUserIsBack() throws Exception {
        String started = TODAY.minusDays(3).toString();
        HttpResponse<String> created =
                send("POST", "/api/injuries", body("spalla destra", "ACTIVE", "21", "DOCTOR", started));

        assertThat(created.statusCode()).isEqualTo(201);
        JsonNode injury = JSON.readTree(created.body());
        assertThat(injury.path("expectedReturnOn").asString())
                .isEqualTo(TODAY.plusDays(21).toString());
        assertThat(injury.path("daysLeft").asInt()).isEqualTo(21);
        assertThat(injury.path("estimateSource").asString()).isEqualTo("DOCTOR");
        JsonNode list = JSON.readTree(send("GET", "/api/injuries", null).body());
        assertThat(list).hasSize(1);
        assertThat(list.get(0).path("bodyArea").asString()).isEqualTo("spalla destra");
        assertThat(list.get(0).path("muscleGroups").get(0).asString()).isEqualTo("shoulders");
    }

    @Test
    void anInjuryWithoutAnEstimateHasNoReturnDate() throws Exception {
        JsonNode injury =
                JSON.readTree(send("POST", "/api/injuries", body("ginocchio", "ACTIVE", null, null, TODAY.toString()))
                        .body());

        assertThat(injury.path("expectedReturnOn").isNull()).isTrue();
        assertThat(injury.path("daysLeft").isNull()).isTrue();
    }

    @Test
    void resolvingStampsTheDayAndMovingTheEstimateRestartsTheCount() throws Exception {
        JsonNode created = JSON.readTree(send(
                        "POST",
                        "/api/injuries",
                        body(
                                "spalla",
                                "ACTIVE",
                                "10",
                                "CLAUDE",
                                TODAY.minusDays(2).toString()))
                .body());
        String id = created.path("id").asString();

        JsonNode longer = JSON.readTree(send(
                        "PUT",
                        "/api/injuries/" + id,
                        body(
                                "spalla",
                                "RECOVERING",
                                "30",
                                "DOCTOR",
                                TODAY.minusDays(2).toString()))
                .body());
        assertThat(longer.path("daysLeft").asInt()).isEqualTo(30);
        assertThat(longer.path("estimateSource").asString()).isEqualTo("DOCTOR");

        JsonNode resolved = JSON.readTree(send(
                        "PUT",
                        "/api/injuries/" + id,
                        body(
                                "spalla",
                                "RESOLVED",
                                "30",
                                "DOCTOR",
                                TODAY.minusDays(2).toString()))
                .body());
        assertThat(resolved.path("resolvedOn").asString()).isEqualTo(TODAY.toString());
        assertThat(resolved.path("daysLeft").asInt())
                .as("same estimate, same start")
                .isEqualTo(30);
    }

    @Test
    void aDoctorsEstimateIsNotReplacedByClaudes() throws Exception {
        String id = JSON.readTree(
                        send("POST", "/api/injuries", body("spalla", "ACTIVE", "21", "DOCTOR", TODAY.toString()))
                                .body())
                .path("id")
                .asString();

        HttpResponse<String> response =
                send("PUT", "/api/injuries/" + id, body("spalla", "ACTIVE", "7", "CLAUDE", TODAY.toString()));

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(JSON.readTree(send("GET", "/api/injuries", null).body())
                        .get(0)
                        .path("estimatedRecoveryDays")
                        .asInt())
                .isEqualTo(21);
    }

    @Test
    void badInputIsRefusedWith400AndNothingIsSaved() throws Exception {
        String ok = TODAY.toString();
        assertThat(send("POST", "/api/injuries", body(" ", "ACTIVE", null, null, ok))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/injuries", body("x".repeat(81), "ACTIVE", null, null, ok))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/injuries",
                                body(
                                        "spalla",
                                        "ACTIVE",
                                        null,
                                        null,
                                        TODAY.plusDays(1).toString()))
                        .statusCode())
                .as("future start")
                .isEqualTo(400);
        assertThat(send("POST", "/api/injuries", body("spalla", "ACTIVE", "0", "DOCTOR", ok))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/injuries", body("spalla", "ACTIVE", "731", "DOCTOR", ok))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/injuries",
                                "{\"bodyArea\": \"a\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", "
                                        + "\"muscleGroups\": [], \"startedOn\": \"" + ok
                                        + "\", \"estimatedRecoveryDays\": 5}")
                        .statusCode())
                .as("estimate without source")
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/injuries",
                                "{\"bodyArea\": \"a\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", "
                                        + "\"muscleGroups\": [\"Shoulders; DROP\"], \"startedOn\": \"" + ok + "\"}")
                        .statusCode())
                .as("muscle key must be a plain key")
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/injuries",
                                "{\"bodyArea\": \"a\", \"kind\": \"NOPE\", \"status\": \"ACTIVE\", "
                                        + "\"muscleGroups\": [], \"startedOn\": \"" + ok + "\"}")
                        .statusCode())
                .as("unknown enum")
                .isEqualTo(400);
        assertThat(JSON.readTree(send("GET", "/api/injuries", null).body())).isEmpty();
    }

    @Test
    void unknownInjuryIs404AndTheBodyMustBeJson() throws Exception {
        assertThat(send(
                                "PUT",
                                "/api/injuries/00000000-0000-0000-0000-000000000001",
                                body("spalla", "ACTIVE", null, null, TODAY.toString()))
                        .statusCode())
                .isEqualTo(404);
        HttpResponse<String> text =
                send("POST", "/api/injuries", body("spalla", "ACTIVE", null, null, TODAY.toString()), "text/plain");
        assertThat(text.statusCode())
                .as("a form post from another site cannot send JSON without a preflight")
                .isEqualTo(415);
    }

    @Test
    void summaryOfAnEmptyDatabaseSaysThereIsNoDataYet() throws Exception {
        JsonNode summary = JSON.readTree(send("GET", "/api/summary", null).body());

        assertThat(summary.path("today").asString()).isEqualTo(TODAY.toString());
        assertThat(summary.path("lastWorkoutOn").isNull()).isTrue();
        assertThat(summary.path("signals")).hasSize(1);
        assertThat(summary.path("signals").get(0).path("code").asString()).isEqualTo("NO_DATA");
    }

    @Test
    void summaryShowsAnOpenInjuryAndHidesAResolvedOne() throws Exception {
        send("POST", "/api/injuries", body("spalla destra", "ACTIVE", "14", "CLAUDE", TODAY.toString()));
        send(
                "POST",
                "/api/injuries",
                body("polso", "RESOLVED", null, null, TODAY.minusDays(30).toString()));

        JsonNode signals =
                JSON.readTree(send("GET", "/api/summary", null).body()).path("signals");

        assertThat(signals).hasSize(2);
        assertThat(signals.get(1).path("code").asString()).isEqualTo("INJURY");
        assertThat(signals.get(1).path("title").asString()).isEqualTo("Infortunio in corso: spalla destra");
        assertThat(signals.get(1).path("detail").asString()).startsWith("Stima del coach, non medica: 14 giorni");
    }

    @Test
    void deletingAnInjuryRemovesItAndAnUnknownOneIsRefused() throws Exception {
        String id = JSON.readTree(send("POST", "/api/injuries", body("polso", "ACTIVE", null, null, TODAY.toString()))
                        .body())
                .path("id")
                .asString();

        assertThat(send("DELETE", "/api/injuries/" + id, null).statusCode()).isEqualTo(204);

        assertThat(JSON.readTree(send("GET", "/api/injuries", null).body()).size())
                .isZero();
        assertThat(send("DELETE", "/api/injuries/" + id, null).statusCode()).isEqualTo(404);
    }

    private HttpResponse<String> send(String method, String path, String json) throws Exception {
        return send(method, path, json, "application/json");
    }

    private HttpResponse<String> send(String method, String path, String json, String contentType) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t");
        if (json == null) {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        } else {
            builder.header("Content-Type", contentType).method(method, HttpRequest.BodyPublishers.ofString(json));
        }
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
