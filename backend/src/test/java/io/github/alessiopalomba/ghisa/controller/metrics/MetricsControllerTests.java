package io.github.alessiopalomba.ghisa.controller.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.stream.StreamSupport;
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
 * The read-only REST (ADR 0015) end to end: stored Hevy JSON in a real Postgres, real HTTP on 127.0.0.1, invented
 * data. No call to Hevy.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class MetricsControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private GhisaProperties properties;

    @BeforeEach
    void storedData() {
        jdbc.sql("DELETE FROM workout").update();
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        workout("w1", "2026-11-02T18:00:00Z", """
                {"id": "w1", "title": "Lower", "routine_id": "r1", "start_time": "2026-11-02T18:00:00Z",
                 "end_time": "2026-11-02T18:55:00Z", "exercises": [
                   {"index": 0, "title": "Squat", "exercise_template_id": "t-squat", "sets": [
                     {"index": 0, "type": "normal", "weight_kg": 100, "reps": 5}]}]}
                """, false);
        workout("w2", "2026-11-09T18:00:00Z", """
                {"id": "w2", "title": "Lower", "routine_id": "r1", "start_time": "2026-11-09T18:00:00Z",
                 "end_time": "2026-11-09T19:00:00Z", "exercises": [
                   {"index": 0, "title": "Squat", "exercise_template_id": "t-squat", "sets": [
                     {"index": 0, "type": "normal", "weight_kg": 105, "reps": 5}]}]}
                """, false);
        workout("gone", "2026-11-16T18:00:00Z", """
                {"id": "gone", "start_time": "2026-11-16T18:00:00Z", "exercises": []}
                """, true);
        resource("ROUTINE", "r1", """
                {"id": "r1", "title": "Lower", "updated_at": "2026-11-01T08:00:00Z", "exercises": [
                  {"index": 0, "title": "Squat", "exercise_template_id": "t-squat", "rest_seconds": 150, "sets": [{}]}]}
                """);
        resource("EXERCISE_TEMPLATE", "t-squat", """
                {"id": "t-squat", "title": "Squat (Barbell)", "type": "weight_reps",
                 "primary_muscle_group": "quadriceps", "secondary_muscle_groups": ["glutes"], "is_custom": false}
                """);
        resource("BODY_MEASUREMENT", "2026-11-10", "{\"id\": \"m2\", \"date\": \"2026-11-10\", \"weight_kg\": 80.1}");
        resource("BODY_MEASUREMENT", "2026-11-03", "{\"id\": \"m1\", \"date\": \"2026-11-03\", \"weight_kg\": 80.5}");
    }

    @Test
    void overviewCountsOnlyWorkoutsStillOnHevy() throws Exception {
        JsonNode overview = get("/api/overview");

        assertThat(overview.path("workouts").asInt()).isEqualTo(2);
        assertThat(overview.path("totalVolumeKg").asDouble()).isEqualTo(1025.0);
        assertThat(overview.path("weeks")).hasSize(2);
        assertThat(overview.path("weeks").get(0).path("weekStart").asString()).isEqualTo("2026-11-02");
        assertThat(overview.path("lastWorkout").asString()).isEqualTo("2026-11-09T18:00:00Z");
    }

    @Test
    void workoutsAreListedNewestFirstAndOneCanBeOpened() throws Exception {
        JsonNode list = get("/api/workouts");

        assertThat(list).hasSize(2);
        assertThat(list.get(0).path("id").asString()).isEqualTo("w2");
        JsonNode detail = get("/api/workouts/w1");
        assertThat(detail.path("summary").path("durationMinutes").asInt()).isEqualTo(55);
        assertThat(detail.path("sets")).hasSize(1);
        assertThat(detail.path("sets").get(0).path("weightKg").asDouble()).isEqualTo(100.0);
    }

    @Test
    void exercisesShowProgressAndThePlannedRest() throws Exception {
        UUID routine = UUID.randomUUID();
        jdbc.sql("DELETE FROM own_routine").update();
        jdbc.sql("INSERT INTO own_routine (user_id, id, title, updated_at) VALUES (?, ?, 'Lower', now())")
                .params(userId(), routine)
                .update();
        jdbc.sql("""
                INSERT INTO own_routine_exercise (user_id, routine_id, exercise_index, template_id, title, rest_seconds)
                VALUES (?, ?, 0, 't-squat', 'Squat (Barbell)', 150)
                """).params(userId(), routine).update();
        JsonNode list = get("/api/exercises");
        JsonNode detail = get("/api/exercises/t-squat");
        jdbc.sql("DELETE FROM own_routine").update();

        assertThat(list).hasSize(1);
        assertThat(list.get(0).path("title").asString()).isEqualTo("Squat (Barbell)");
        assertThat(list.get(0).path("maxWeightKg").asDouble()).isEqualTo(105.0);
        assertThat(detail.path("history")).hasSize(2);
        assertThat(detail.path("plannedRestSeconds").asInt()).isEqualTo(150);
    }

    @Test
    void aHevyExerciseAndItsGhisaTwinHaveOneHistory() throws Exception {
        workout("w3", "2026-11-12T18:00:00Z", """
                {"id": "w3", "title": "Upper", "start_time": "2026-11-12T18:00:00Z",
                 "end_time": "2026-11-12T19:00:00Z", "exercises": [
                   {"index": 0, "title": "Bench Press (Barbell)", "exercise_template_id": "79D0BB3A", "sets": [
                     {"index": 0, "type": "normal", "weight_kg": 60, "reps": 5}]}]}
                """, false);
        UUID workout = UUID.randomUUID();
        jdbc.sql("INSERT INTO workout (user_id, id, title, start_time, end_time)"
                        + " VALUES (?, ?, 'Upper', '2026-11-19T18:00:00Z', '2026-11-19T19:00:00Z')")
                .params(userId(), workout)
                .update();
        jdbc.sql("INSERT INTO workout_set (user_id, workout_id, exercise_index, set_index, template_id,"
                        + " exercise_title, type, weight_kg, reps)"
                        + " VALUES (?, ?, 0, 0, 'gx-barbell-bench-press', 'Panca piana', 'normal', 70, 5)")
                .params(userId(), workout)
                .update();

        JsonNode bench = StreamSupport.stream(get("/api/exercises").spliterator(), false)
                .filter(e -> e.path("title").asString().startsWith("Panca"))
                .findFirst()
                .orElseThrow();
        assertThat(bench.path("templateId").asString()).isEqualTo("gx-barbell-bench-press");
        assertThat(bench.path("sessions").asInt()).isEqualTo(2);
        assertThat(get("/api/exercises")).hasSize(2);
        // Asked with either id.
        assertThat(get("/api/exercises/79D0BB3A").path("history")).hasSize(2);
        assertThat(get("/api/exercises/gx-barbell-bench-press").path("history")).hasSize(2);
        assertThat(get("/api/last-sets"))
                .filteredOn(l -> l.path("templateId").asString().equals("gx-barbell-bench-press"))
                .hasSize(1);
        jdbc.sql("DELETE FROM workout").update();
    }

    @Test
    void musclesRoutinesAndMeasurementsAreServed() throws Exception {
        assertThat(get("/api/muscles").get(0).path("muscleGroup").asString()).isEqualTo("quadriceps");
        assertThat(get("/api/routines")
                        .get(0)
                        .path("exercises")
                        .get(0)
                        .path("restSeconds")
                        .asInt())
                .isEqualTo(150);
        JsonNode measurements = get("/api/measurements");
        assertThat(measurements.get(0).path("date").asString())
                .as("oldest first")
                .isEqualTo("2026-11-03");
        assertThat(measurements.get(1).path("values").path("weight_kg").asDouble())
                .isEqualTo(80.1);
    }

    @Test
    void anOwnCopyAndTheHevyRoutineItCameFromCountAsOne() throws Exception {
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM own_routine").update();
        Instant now = Instant.now();
        for (int daysAgo : new int[] {28, 21}) {
            Instant start = now.minus(daysAgo, ChronoUnit.DAYS);
            workout("h" + daysAgo, start.toString(), """
                    {"id": "h%d", "title": "Lower", "routine_id": "r1", "start_time": "%s", "exercises": []}
                    """.formatted(daysAgo, start), false);
        }
        UUID copy = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO own_routine (user_id, id, title, source_hevy_id, updated_at)
                VALUES (?, ?, 'Lower', 'r1', now())
                """).params(userId(), copy).update();
        jdbc.sql("""
                INSERT INTO workout (user_id, id, title, routine_id, start_time, end_time)
                VALUES (?, gen_random_uuid(), 'Lower', ?, now() - interval '1 day', now() - interval '1 day')
                """).params(userId(), copy.toString()).update();
        try {
            assertThat(get("/api/overview").path("routines")).singleElement().satisfies(routine -> {
                assertThat(routine.path("routineId").asString()).isEqualTo(copy.toString());
                assertThat(routine.path("sessions").asInt()).isEqualTo(3);
            });
            assertThat(get("/api/summary").path("signals"))
                    .extracting(signal -> signal.path("code").asString())
                    .doesNotContain("ROUTINE_LATE");
        } finally {
            jdbc.sql("DELETE FROM workout").update();
            jdbc.sql("DELETE FROM own_routine").update();
        }
    }

    @Test
    void unknownWorkoutAndExerciseAnswer404() throws Exception {
        assertThat(status("/api/workouts/nope")).isEqualTo(404);
        assertThat(status("/api/exercises/nope")).isEqualTo(404);
    }

    private JsonNode get(String path) throws Exception {
        HttpResponse<String> response = send(path);
        assertThat(response.statusCode()).isEqualTo(200);
        return JSON.readTree(response.body());
    }

    private int status(String path) throws Exception {
        return send(path).statusCode();
    }

    private HttpResponse<String> send(String path) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                            .GET()
                            .build(),
                    HttpResponse.BodyHandlers.ofString());
        }
    }

    private void workout(String id, String start, String json, boolean deleted) {
        jdbc.sql("""
                INSERT INTO hevy_workout_raw (user_id, hevy_workout_id, payload, hevy_updated_at, synced_at, deleted_at)
                VALUES (?, ?, CAST(? AS jsonb), ?, now(), ?)
                """)
                .params(userId(), id, json, OffsetDateTime.parse(start), deleted ? OffsetDateTime.parse(start) : null)
                .update();
    }

    private void resource(String kind, String id, String json) {
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, ?, ?, CAST(? AS jsonb), now())
                """).params(userId(), kind, id, json).update();
    }

    private UUID userId() {
        return properties.userId();
    }
}
