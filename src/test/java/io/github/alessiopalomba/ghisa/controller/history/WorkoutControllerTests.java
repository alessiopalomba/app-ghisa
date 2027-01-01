package io.github.alessiopalomba.ghisa.controller.history;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import java.time.OffsetDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Own workouts (ADR 0028) end to end against a real Postgres, with invented data. No call to Hevy. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class WorkoutControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ID = "11111111-1111-1111-1111-111111111111";
    private static final String HEVY_ID = "22222222-2222-2222-2222-222222222222";
    private static final String BODY = """
            {"title": "Gambe", "routineId": "r1", "startTime": "2026-11-09T18:00:00Z", "endTime": "2026-11-09T19:00:00Z",
             "sets": [
              {"exerciseIndex": 1, "templateId": "t-plank", "exerciseTitle": "Plank", "setIndex": 0, "type": "normal",
               "durationSeconds": 45},
              {"exerciseIndex": 0, "templateId": "t-squat", "exerciseTitle": "Squat", "setIndex": 0, "type": "normal",
               "weightKg": 105, "reps": 5, "rpe": 8.5, "completedAt": "2026-11-09T18:05:00Z"}]}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private GhisaProperties properties;

    @BeforeEach
    void storedData() {
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        // The same session recorded on Hevy too, and an older one.
        imported(HEVY_ID, "2026-11-09T18:10:00Z", "2026-11-09T19:05:00Z", 105);
        imported("older", "2026-11-02T18:00:00Z", "2026-11-02T19:00:00Z", 100);
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, 'EXERCISE_TEMPLATE', 't-squat', CAST(? AS jsonb), now())
                """).params(properties.userId(), """
                {"id": "t-squat", "title": "Squat (Barbell)", "primary_muscle_group": "quadriceps"}
                """).update();
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, 'EXERCISE_TEMPLATE', 't-plank', CAST(? AS jsonb), now())
                """).params(properties.userId(), """
                {"id": "t-plank", "title": "Plank", "is_custom": true}
                """).update();
    }

    @Test
    void sendingAWorkoutTwiceKeepsOneWithItsSetsInOrder() throws Exception {
        save(ID, BODY);
        JsonNode saved = read(save(ID, BODY));

        assertThat(saved.path("summary").path("source").asString()).isEqualTo("GHISA");
        assertThat(saved.path("summary").path("volumeKg").asDouble()).isEqualTo(525.0);
        assertThat(saved.path("sets").get(0).path("templateId").asString()).isEqualTo("t-squat");
        assertThat(saved.path("sets").get(0).path("completedAt").asString()).isEqualTo("2026-11-09T18:05:00Z");
        assertThat(count("workout")).isEqualTo(1);
        assertThat(count("workout_set")).isEqualTo(2);
    }

    @Test
    void anInventedExerciseIsRefusedAndAStoredOneStaysValid() throws Exception {
        assertThat(save(ID, BODY.replace("t-plank", "gx-invented")).getStatus()).isEqualTo(400);
        assertThat(count("workout")).isZero();

        read(save(ID, BODY.replace("t-plank", "gx-front-plank")));
        // "t-squat" stays in the imported workouts once Hevy's exercises are gone: a queued workout is still accepted.
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        read(save(ID, BODY.replace("t-plank", "gx-front-plank")));
    }

    @Test
    void aQueuedWorkoutWithALinkedHevyIdNeedsNoHevyCatalogue() throws Exception {
        jdbc.sql("DELETE FROM hevy_resource_raw").update();

        read(save(ID, BODY.replace("t-plank", "79D0BB3A").replace("t-squat", "gx-barbell-squat")));
    }

    @Test
    void sendingItAgainReplacesTheWholeWorkout() throws Exception {
        save(ID, BODY);
        save(ID, BODY.replace("Gambe", "Gambe 2").replace("105", "110"));

        JsonNode export = read(send(get("/api/workouts/export")));
        assertThat(export).hasSize(1);
        assertThat(export.get(0).path("id").asString()).isEqualTo(ID);
        assertThat(export.get(0).path("title").asString()).isEqualTo("Gambe 2");
        assertThat(export.get(0).path("routineId").asString()).isEqualTo("r1");
        assertThat(export.get(0).path("sets")).hasSize(2);
        assertThat(export.get(0).path("sets").get(0).path("weightKg").asDouble())
                .isEqualTo(110.0);
    }

    @Test
    void everyReadCountsTheOwnWorkoutOnceInPlaceOfTheOverlappingOne() throws Exception {
        save(ID, BODY);

        assertThat(read(send(get("/api/overview"))).path("workouts").asInt()).isEqualTo(2);
        JsonNode list = read(send(get("/api/workouts")));
        assertThat(list)
                .extracting(
                        w -> w.path("id").asString() + " " + w.path("source").asString())
                .containsExactly(ID + " GHISA", "older HEVY");
        assertThat(send(get("/api/workouts/" + ID)).getStatus()).isEqualTo(200);
        assertThat(send(get("/api/workouts/" + HEVY_ID)).getStatus()).isEqualTo(404);
        assertThat(read(send(get("/api/exercises"))))
                .extracting(e -> e.path("templateId").asString() + " "
                        + e.path("sessions").asInt())
                .containsExactly("t-plank 1", "t-squat 2");
        assertThat(read(send(get("/api/exercises/t-squat"))).path("history")).hasSize(2);
        assertThat(read(send(get("/api/muscles"))).get(0).path("muscleGroup").asString())
                .isEqualTo("quadriceps");
        assertThat(send(get("/api/summary")).getStatus()).isEqualTo(200);
        assertThat(count("hevy_workout_raw")).as("hidden, not deleted").isEqualTo(2);
    }

    @Test
    void lastSetsComeFromTheLatestWorkoutWithTheExercise() throws Exception {
        save(ID, BODY);

        JsonNode last = read(send(get("/api/last-sets")));

        assertThat(last)
                .extracting(l -> l.path("templateId").asString() + " "
                        + l.path("workoutId").asString())
                .containsExactly("t-squat " + ID, "t-plank " + ID);
        assertThat(last.get(0).path("startTime").asString()).isEqualTo("2026-11-09T18:00:00Z");
        assertThat(last.get(0).path("sets").get(0).path("reps").asInt()).isEqualTo(5);
    }

    @Test
    void anImportedWorkoutCannotBeOverwrittenOrDeleted() throws Exception {
        assertThat(save(HEVY_ID, BODY).getStatus()).isEqualTo(409);
        assertThat(send(delete("/api/workouts/" + HEVY_ID)).getStatus()).isEqualTo(404);
        assertThat(count("workout")).isZero();
        assertThat(count("hevy_workout_raw")).isEqualTo(2);
    }

    @Test
    void anOwnWorkoutCanBeDeletedOnceWithItsSets() throws Exception {
        save(ID, BODY);

        assertThat(send(delete("/api/workouts/" + ID)).getStatus()).isEqualTo(204);
        assertThat(count("workout_set")).isZero();
        assertThat(send(delete("/api/workouts/" + ID)).getStatus()).isEqualTo(404);
    }

    @Test
    void badBodiesAre400AndNothingIsStored() throws Exception {
        for (String body : new String[] {
            BODY.replace("Gambe", ""),
            BODY.replace("105", "1001"),
            BODY.replace("\"type\": \"normal\",", ""),
            BODY.replace("\"setIndex\": 0,", ""),
            "{}",
            "nope",
            "null",
            BODY.replace("\"reps\": 5", "\"reps\": 5.5"),
            BODY.replace("\"durationSeconds\": 45", "\"durationSeconds\": 45.9"),
            BODY.replace("\"exerciseIndex\": 1", "\"exerciseIndex\": 1.2"),
            BODY.replace("\"setIndex\": 0", "\"setIndex\": 0.5"),
            BODY.replace("Gambe", "a\\ud800"),
            BODY.replace("2026-11-09T18:05:00Z", "+999999-01-01T00:00:00Z")
        }) {
            assertThat(save(ID, body).getStatus()).as(body).isEqualTo(400);
        }
        assertThat(save("not-a-uuid", BODY).getStatus()).isEqualTo(400);
        assertThat(count("workout")).isZero();
    }

    private MockHttpServletResponse save(String id, String body) throws Exception {
        return send(put("/api/workouts/" + id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private MockHttpServletResponse send(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("Host", "localhost").with(csrf()))
                .andReturn()
                .getResponse();
    }

    private static JsonNode read(MockHttpServletResponse response) throws Exception {
        assertThat(response.getStatus()).isEqualTo(200);
        return JSON.readTree(response.getContentAsString());
    }

    private long count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }

    private void imported(String id, String start, String end, int kg) {
        jdbc.sql("""
                INSERT INTO hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at, synced_at)
                VALUES (?, ?, CAST(? AS jsonb), ?, now())
                """)
                .params(properties.userId(), id, """
                {"id": "%s", "title": "Lower", "start_time": "%s", "end_time": "%s", "exercises": [
                  {"index": 0, "title": "Squat", "exercise_template_id": "t-squat", "sets": [
                    {"index": 0, "type": "normal", "weight_kg": %d, "reps": 5}]}]}
                """.formatted(id, start, end, kg), OffsetDateTime.parse(start))
                .update();
    }
}
