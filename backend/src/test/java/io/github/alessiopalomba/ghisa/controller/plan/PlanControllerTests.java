package io.github.alessiopalomba.ghisa.controller.plan;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The yearly plan and its warnings in the entry summary (ADR 0020) end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class PlanControllerTests {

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

    private static String phase(String kind, String name, int weeks) {
        return "{\"kind\": \"" + kind + "\", \"name\": \"" + name + "\", \"weeks\": " + weeks
                + ", \"notes\": \"note\"}";
    }

    private static String plan(String name, LocalDate start, String... phases) {
        return "{\"name\": \"" + name + "\", \"goal\": \"massa\", \"daysPerWeek\": 4"
                + (start == null ? "" : ", \"startsOn\": \"" + start + "\"") + ", \"phases\": ["
                + String.join(",", phases) + "]}";
    }

    private JsonNode create(String json) throws Exception {
        HttpResponse<String> response = send("POST", "/api/plans", json);
        assertThat(response.statusCode()).isEqualTo(201);
        return JSON.readTree(response.body());
    }

    private List<String> signalCodes() throws Exception {
        List<String> codes = new ArrayList<>();
        JSON.readTree(send("GET", "/api/summary", null).body())
                .path("signals")
                .forEach(s -> codes.add(s.path("code").asString()));
        return codes;
    }

    @Test
    void thereIsNoActivePlanAtFirst() throws Exception {
        assertThat(send("GET", "/api/plans/active", null).statusCode()).isEqualTo(404);
    }

    @Test
    void thePhasesFollowEachOtherFromTheStartDay() throws Exception {
        JsonNode created =
                create(plan("  Anno  ", null, phase("ACCUMULATION", " Volume ", 3), phase("DELOAD", "Scarico", 1)));

        assertThat(created.path("name").asString()).isEqualTo("Anno");
        assertThat(created.path("goal").asString()).isEqualTo("massa");
        assertThat(created.path("daysPerWeek").asInt()).isEqualTo(4);
        assertThat(created.path("status").asString()).isEqualTo("ACTIVE");
        assertThat(created.path("startsOn").asString()).isEqualTo(TODAY.toString());
        assertThat(created.path("endsOn").asString())
                .isEqualTo(TODAY.plusDays(27).toString());
        JsonNode first = created.path("phases").get(0);
        assertThat(first.path("name").asString()).isEqualTo("Volume");
        assertThat(first.path("kind").asString()).isEqualTo("ACCUMULATION");
        assertThat(first.path("startsOn").asString()).isEqualTo(TODAY.toString());
        assertThat(first.path("endsOn").asString()).isEqualTo(TODAY.plusDays(20).toString());
        assertThat(first.path("state").asString()).isEqualTo("CURRENT");
        assertThat(first.path("daysLeft").asInt()).isEqualTo(20);
        assertThat(first.path("routineIds")).isEmpty();
        JsonNode second = created.path("phases").get(1);
        assertThat(second.path("startsOn").asString())
                .isEqualTo(TODAY.plusDays(21).toString());
        assertThat(second.path("endsOn").asString())
                .isEqualTo(TODAY.plusDays(27).toString());
        assertThat(second.path("state").asString()).isEqualTo("UPCOMING");
        assertThat(JSON.readTree(send("GET", "/api/plans/active", null).body())
                        .path("id")
                        .asString())
                .isEqualTo(created.path("id").asString());
    }

    @Test
    void aPhaseWhoseWeeksAreOverStaysTheFollowedOneUntilTheUserPassesOn() throws Exception {
        JsonNode created =
                create(plan("Anno", TODAY.minusWeeks(5), phase("ACCUMULATION", "A", 4), phase("DELOAD", "B", 2)));

        assertThat(created.path("phases").get(0).path("state").asString())
                .as("planned weeks over, not confirmed")
                .isEqualTo("DUE");
        assertThat(created.path("phases").get(0).path("daysLeft").asInt()).isEqualTo(-8);
        assertThat(created.path("phases").get(1).path("state").asString()).isEqualTo("UPCOMING");
        assertThat(created.path("phases").get(1).path("startsOn").asString())
                .as("an overdue phase pushes the next one after today")
                .isEqualTo(TODAY.plusDays(1).toString());
    }

    @Test
    void aNewPlanEndsTheOldOneAndKeepsIt() throws Exception {
        create(plan("Vecchio", null, phase("OTHER", "A", 4)));
        JsonNode newer = create(plan("Nuovo", null, phase("OTHER", "B", 4)));

        assertThat(JSON.readTree(send("GET", "/api/plans/active", null).body())
                        .path("name")
                        .asString())
                .isEqualTo("Nuovo");
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan WHERE status = 'ACTIVE'")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan WHERE status = 'ENDED'")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM plan_phase").query(Long.class).single())
                .as("nothing is lost")
                .isEqualTo(2);
        assertThat(newer.path("status").asString()).isEqualTo("ACTIVE");
    }

    @Test
    void whatTheUserSendsIsChecked() throws Exception {
        String ok = phase("OTHER", "A", 4);
        assertThat(send("POST", "/api/plans", plan(" ", null, ok)).statusCode())
                .as("blank name")
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("x".repeat(121), null, ok)).statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null)).statusCode())
                .as("no phases")
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plans",
                                plan(
                                        "A",
                                        null,
                                        java.util.Collections.nCopies(13, ok).toArray(String[]::new)))
                        .statusCode())
                .as("13 phases")
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null, phase("OTHER", "A", 0)))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null, phase("OTHER", "A", 13)))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null, phase("OTHER", " ", 4)))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null, phase("OTHER", "x".repeat(81), 4)))
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plans",
                                plan(
                                        "A",
                                        null,
                                        java.util.Collections.nCopies(6, phase("OTHER", "A", 11))
                                                .toArray(String[]::new)))
                        .statusCode())
                .as("66 weeks in all")
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", plan("A", null, "{\"name\": \"A\", \"weeks\": 4}"))
                        .statusCode())
                .as("no kind")
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", "{\"name\": \"A\", \"daysPerWeek\": 0, \"phases\": [" + ok + "]}")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", "{\"name\": \"A\", \"daysPerWeek\": 7, \"phases\": [" + ok + "]}")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", "{\"name\": \"A\", \"phases\": [" + ok + "]}")
                        .statusCode())
                .as("no days")
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plans",
                                "{\"name\": \"A\", \"goal\": \"" + "g".repeat(201)
                                        + "\", \"daysPerWeek\": 3, \"phases\": [" + ok + "]}")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/plans", "{}").statusCode()).isEqualTo(400);
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan")
                        .query(Long.class)
                        .single())
                .as("nothing saved")
                .isZero();
        assertThat(send(
                                "POST",
                                "/api/plans",
                                plan(
                                        "A",
                                        null,
                                        java.util.Collections.nCopies(12, phase("OTHER", "A", 5))
                                                .toArray(String[]::new)))
                        .statusCode())
                .as("12 phases and 60 weeks are the limits")
                .isEqualTo(201);
    }

    @Test
    void aRoutineMadeForAPhaseIsRememberedOnceAndCheckedFirst() throws Exception {
        JsonNode created = create(plan("Anno", null, phase("ACCUMULATION", "A", 4)));
        String path = "/api/plans/" + created.path("id").asString() + "/phases/"
                + created.path("phases").get(0).path("id").asString() + "/routines";

        assertThat(send("POST", path, "{\"routineId\": \"abc-123\"}").statusCode())
                .isEqualTo(200);
        JsonNode again =
                JSON.readTree(send("POST", path, "{\"routineId\": \"abc-123\"}").body());
        send("POST", path, "{\"routineId\": \"def-456\"}");

        assertThat(again.path("phases").get(0).path("routineIds")).hasSize(1);
        assertThat(JSON.readTree(send("GET", "/api/plans/active", null).body())
                        .path("phases")
                        .get(0)
                        .path("routineIds"))
                .extracting(JsonNode::asString)
                .containsExactly("abc-123", "def-456");
        assertThat(send("POST", path, "{\"routineId\": \"../x\"}").statusCode()).isEqualTo(400);
        assertThat(send("POST", path, "{\"routineId\": \"" + "a".repeat(65) + "\"}")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", path, "{}").statusCode()).isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/plans/" + created.path("id").asString()
                                        + "/phases/00000000-0000-0000-0000-000000000009/routines",
                                "{\"routineId\": \"abc\"}")
                        .statusCode())
                .isEqualTo(404);
        assertThat(send(
                                "POST",
                                "/api/plans/00000000-0000-0000-0000-000000000009/phases/"
                                        + created.path("phases")
                                                .get(0)
                                                .path("id")
                                                .asString() + "/routines",
                                "{\"routineId\": \"abc\"}")
                        .statusCode())
                .isEqualTo(404);
    }

    @Test
    void aPhaseHoldsAtMostFourteenRoutines() throws Exception {
        JsonNode created = create(plan("Anno", null, phase("ACCUMULATION", "A", 4)));
        String path = "/api/plans/" + created.path("id").asString() + "/phases/"
                + created.path("phases").get(0).path("id").asString() + "/routines";

        for (int i = 0; i < 14; i++) {
            assertThat(send("POST", path, "{\"routineId\": \"r" + i + "\"}").statusCode())
                    .isEqualTo(200);
        }

        assertThat(send("POST", path, "{\"routineId\": \"r14\"}").statusCode()).isEqualTo(400);
        assertThat(send("POST", path, "{\"routineId\": \"r3\"}").statusCode())
                .as("one already there is fine")
                .isEqualTo(200);
    }

    @Test
    void theEntrySummaryWarnsAboutAPhaseWithoutRoutinesAndOneAboutToEnd() throws Exception {
        assertThat(signalCodes())
                .as("no plan, no plan signals")
                .noneMatch(c -> c.startsWith("PHASE_") || c.startsWith("PLAN_"));

        JsonNode created = create(
                plan("Anno", TODAY.minusWeeks(3), phase("ACCUMULATION", "Volume", 4), phase("DELOAD", "Scarico", 1)));

        assertThat(signalCodes()).contains("PHASE_NO_ROUTINES", "PHASE_ENDING");

        send(
                "POST",
                "/api/plans/" + created.path("id").asString() + "/phases/"
                        + created.path("phases").get(0).path("id").asString() + "/routines",
                "{\"routineId\": \"abc\"}");
        assertThat(signalCodes())
                .as("routines made")
                .doesNotContain("PHASE_NO_ROUTINES")
                .contains("PHASE_ENDING");
    }

    @Test
    void theEntrySummarySaysWhenThePlanIsOver() throws Exception {
        create(plan("Anno", TODAY.minusWeeks(9), phase("ACCUMULATION", "Volume", 4)));

        assertThat(signalCodes()).contains("PLAN_DUE");
    }

    @Test
    void theEntrySummaryAsksToPassOnWhenAPhaseIsDueAndAnnouncesTheNextOne() throws Exception {
        create(plan("Anno", TODAY.minusWeeks(5), phase("ACCUMULATION", "Volume", 4), phase("DELOAD", "Scarico", 1)));

        assertThat(signalCodes()).contains("PHASE_DUE").doesNotContain("PHASE_ENDING", "PLAN_ENDED");
    }

    @Test
    void deletingAPlanRemovesItAndItsPhases() throws Exception {
        String id = create(plan("Anno", null, phase("ACCUMULATION", "Volume", 3), phase("DELOAD", "Scarico", 1)))
                .path("id")
                .asString();

        assertThat(send("DELETE", "/api/plans/" + id, null).statusCode()).isEqualTo(204);

        assertThat(send("GET", "/api/plans/active", null).statusCode()).isEqualTo(404);
        assertThat(jdbc.sql("SELECT count(*) FROM plan_phase").query(Long.class).single())
                .isZero();
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan")
                        .query(Long.class)
                        .single())
                .isZero();
        assertThat(send("DELETE", "/api/plans/" + id, null).statusCode()).isEqualTo(404);
    }

    private HttpResponse<String> send(String method, String path, String json) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t");
        if (json == null) {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        } else {
            builder.header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(json));
        }
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
