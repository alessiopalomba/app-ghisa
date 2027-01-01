package io.github.alessiopalomba.ghisa.controller.routines;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.controller.FakeHevyConfiguration;
import io.github.alessiopalomba.ghisa.controller.HevyRows;
import io.github.alessiopalomba.ghisa.controller.RoutineTestData;
import io.github.alessiopalomba.ghisa.model.dto.hevy.HevyResourceDto;
import io.github.alessiopalomba.ghisa.model.hevy.HevyResourceKind;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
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

/**
 * Reading the imported routines: real HTTP and Postgres, Hevy replaced by a mock server (invented data). The mock server
 * fails the test on any request nobody expected, so "no call to Hevy" is checked too.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({HevyRows.class, TestcontainersConfiguration.class, FakeHevyConfiguration.class})
class RoutineControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private FakeHevyConfiguration.FakeHevy hevy;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevyRows resources;

    @BeforeEach
    void storeTheUsersData() {
        hevy.server().reset();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        for (String template : RoutineTestData.TEMPLATES) {
            resources.storeOne(HevyResourceKind.EXERCISE_TEMPLATE, new HevyResourceDto(idOf(template), null, template));
        }
        storeRoutine("Invented lower day", RoutineTestData.READ_AT);
    }

    private void storeRoutine(String title, Instant updatedAt) {
        resources.storeOne(
                HevyResourceKind.ROUTINE,
                new HevyResourceDto(RoutineTestData.ID, updatedAt, RoutineTestData.routine(title, updatedAt)));
    }

    private static String idOf(String json) {
        return JSON.readTree(json).path("id").asString();
    }

    @Test
    void readsAStoredRoutineForEditing() throws Exception {
        HttpResponse<String> response = send("GET", "/api/routines/r-0001", null, null);

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode routine = JSON.readTree(response.body());
        assertThat(routine.path("id").asString()).isEqualTo("r-0001");
        assertThat(routine.path("title").asString()).isEqualTo("Invented lower day");
        assertThat(routine.path("updatedAt").asString()).isEqualTo("2026-12-01T10:00:00Z");
        JsonNode exercise = routine.path("exercises").get(0);
        assertThat(exercise.path("templateId").asString()).isEqualTo("tmpl-squat");
        assertThat(exercise.path("restSeconds").asInt()).isEqualTo(120);
        assertThat(exercise.path("notes").get(0).asString()).isEqualTo("Pausa in buca");
        assertThat(exercise.path("sets")).hasSize(2);
        assertThat(exercise.path("sets").get(1).path("repRangeStart").asInt()).isEqualTo(6);
        hevy.server().verify();
    }

    @Test
    void foldersAreListedInHevyOrder() throws Exception {
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto("12", null, "{\"id\": 12, \"index\": 1, \"title\": \"Massa\"}"));
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto("11", null, "{\"id\": 11, \"index\": 0, \"title\": \"Rientro\"}"));
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto("13", null, "{\"id\": 13, \"title\": \"Senza ordine\"}"));

        JsonNode folders =
                JSON.readTree(send("GET", "/api/routine-folders", null, null).body());

        assertThat(folders)
                .extracting(f -> f.path("title").asString())
                .containsExactly("Rientro", "Massa", "Senza ordine");
        assertThat(folders.get(0).path("id").asLong()).isEqualTo(11);
    }

    @Test
    void anUnknownRoutineOrAStrangeIdIsNotFound() throws Exception {
        assertThat(send("GET", "/api/routines/r-9999", null, null).statusCode()).isEqualTo(404);
        assertThat(send("GET", "/api/routines/r.0001", null, null).statusCode()).isEqualTo(404);
        assertThat(send("GET", "/api/routines/r%2F1", null, null).statusCode())
                .as("an id with a slash is refused")
                .isGreaterThanOrEqualTo(400)
                .isLessThan(500);
        hevy.server().verify();
    }

    @Test
    void aDeletedRoutineIsNotFound() throws Exception {
        jdbc.sql("UPDATE hevy_resource_raw SET deleted_at = now() WHERE kind = 'ROUTINE'")
                .update();

        assertThat(send("GET", "/api/routines/r-0001", null, null).statusCode()).isEqualTo(404);
    }

    @Test
    void listsTheExerciseTemplatesForThePicker() throws Exception {
        JsonNode templates =
                JSON.readTree(send("GET", "/api/exercise-templates", null, null).body());

        List<String> ids = templates.findValuesAsString("id");
        assertThat(ids.stream().filter(id -> id.startsWith("gx-"))).hasSize(849);
        assertThat(ids.stream().filter(id -> !id.startsWith("gx-")))
                .containsExactlyInAnyOrder("tmpl-squat", "tmpl-bench");
    }

    @Test
    void theGuideOfOurExerciseHasStepsAndAttribution() throws Exception {
        JsonNode guide = JSON.readTree(send("GET", "/api/exercise-templates/gx-front-plank", null, null)
                .body());

        assertThat(guide.path("title").asString()).isEqualTo("Plank");
        assertThat(guide.path("instructions")).isNotEmpty();
        assertThat(guide.path("attribution").asString()).contains("MoveKit");
    }

    @Test
    void theGuideOfALinkedHevyIdIsOurs() throws Exception {
        JsonNode guide = JSON.readTree(
                send("GET", "/api/exercise-templates/79D0BB3A", null, null).body());

        assertThat(guide.path("id").asString()).isEqualTo("gx-barbell-bench-press");
        assertThat(guide.path("instructions")).isNotEmpty();
    }

    @Test
    void theGuideOfAHevyExerciseHasNoText() throws Exception {
        JsonNode guide = JSON.readTree(
                send("GET", "/api/exercise-templates/tmpl-squat", null, null).body());

        assertThat(guide.path("id").asString()).isEqualTo("tmpl-squat");
        assertThat(guide.path("title").asString()).isNotBlank();
        assertThat(guide.path("description").isNull()).isTrue();
        assertThat(guide.path("instructions").isArray()).isTrue();
        assertThat(guide.path("instructions")).isEmpty();
        assertThat(send("GET", "/api/exercise-templates/gx-unknown", null, null).statusCode())
                .isEqualTo(404);
        hevy.server().verify();
    }

    @Test
    void nothingCanChangeARoutineOfHevy() throws Exception {
        String body = "{\"title\": \"A\", \"exercises\": []}";
        assertThat(send("PUT", "/api/routines/r-0001", body, "application/json").statusCode())
                .isEqualTo(405);
        assertThat(send("POST", "/api/routines", body, "application/json").statusCode())
                .isEqualTo(405);
        assertThat(send("POST", "/api/routine-programs", body, "application/json")
                        .statusCode())
                .isEqualTo(404);
        hevy.server().verify();
    }

    @Test
    void syncNowNeedsTheHevyKey() throws Exception {
        HttpResponse<String> response = send("POST", "/api/sync", "{}", "application/json");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(response.body()).path("message").asString())
                .isEqualTo("Manca la chiave di Hevy: non posso importare.");
    }

    private HttpResponse<String> send(String method, String path, String body, String contentType) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t");
        if (contentType != null) {
            builder.header("Content-Type", contentType);
        }
        HttpRequest request = builder.method(
                        method,
                        body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body))
                .build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }
}
