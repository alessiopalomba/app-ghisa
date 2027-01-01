package io.github.alessiopalomba.ghisa.controller.routines;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.config.GhisaProperties;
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

/** Own routines (ADR 0029) end to end against a real Postgres, with invented data. No call to Hevy. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class OwnRoutineControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ID = "33333333-3333-3333-3333-333333333333";
    private static final String BODY = """
            {"title": "Spinta", "folder": "Forza", "exercises": [
              {"templateId": "t-bench", "title": "Panca", "restSeconds": 150, "notes": "Gomiti stretti", "sets": [
                {"type": "warmup", "weightKg": 40, "reps": 8}, {"type": "normal", "weightKg": 80, "reps": 5}]},
              {"templateId": "t-plank", "title": "Plank", "sets": [{"type": "normal", "durationSeconds": 45}]}]}
            """;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private GhisaProperties properties;

    @BeforeEach
    void empty() {
        jdbc.sql("DELETE FROM own_routine").update();
        jdbc.sql("DELETE FROM routine_archive").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        for (String id : new String[] {"t-bench", "t-plank"}) {
            stored("EXERCISE_TEMPLATE", id, "{\"id\": \"" + id + "\", \"title\": \"x\", \"is_custom\": true}");
        }
    }

    @Test
    void sendingARoutineTwiceKeepsOneWithEverythingInOrderAndReplacesIt() throws Exception {
        JsonNode first = read(save(ID, BODY));
        JsonNode second = read(save(ID, BODY.replace("Spinta", "Spinta 2").replace("80", "82.5")));

        assertThat(first.path("sourceHevyId").isNull()).isTrue();
        JsonNode list = read(send(get("/api/own-routines")));
        assertThat(list).hasSize(1);
        assertThat(list.get(0)).isEqualTo(second);
        assertThat(second.path("title").asString()).isEqualTo("Spinta 2");
        assertThat(second.path("folder").asString()).isEqualTo("Forza");
        assertThat(second.path("exercises"))
                .extracting(e -> e.path("templateId").asString())
                .containsExactly("t-bench", "t-plank");
        assertThat(second.path("exercises").get(0).path("sets"))
                .extracting(s -> s.path("weightKg").asDouble())
                .containsExactly(40.0, 82.5);
        assertThat(count("own_routine_set")).isEqualTo(3);
    }

    @Test
    void anEmptyRoutineIsAllowedAndCanBeDeletedOnce() throws Exception {
        read(save(ID, BODY));
        assertThat(read(save(ID, "{\"title\": \"Vuota\", \"exercises\": []}")).path("exercises"))
                .isEmpty();

        assertThat(send(delete("/api/own-routines/" + ID)).getStatus()).isEqualTo(204);
        assertThat(count("own_routine_exercise")).isZero();
        assertThat(send(delete("/api/own-routines/" + ID)).getStatus()).isEqualTo(404);
    }

    @Test
    void badBodiesAre400AndNothingIsStored() throws Exception {
        for (String body : new String[] {
            BODY.replace("Spinta", ""),
            BODY.replace("Forza", "f".repeat(101)),
            BODY.replace("Gomiti stretti", "n".repeat(1001)),
            BODY.replace("150", "3601"),
            BODY.replace("80", "1001"),
            BODY.replace("\"reps\": 5", "\"reps\": 5.5"),
            BODY.replace("warmup", "other"),
            BODY.replace("t-plank", ""),
            "{\"title\": \"x\"}",
            "{\"title\": \"x\", \"exercises\": [null]}",
            "{\"title\": \"x\", \"exercises\": [{\"templateId\": \"a\", \"title\": \"a\"}]}",
            "{\"title\": \"x\", \"exercises\": [" + exercises(51) + "]}",
            "null",
            "nope"
        }) {
            assertThat(save(ID, body).getStatus()).as(body).isEqualTo(400);
        }
        assertThat(count("own_routine")).isZero();
    }

    @Test
    void anInventedExerciseIsRefusedButTheStoredOnesAndOursAreNot() throws Exception {
        MockHttpServletResponse invented = save(ID, BODY.replace("t-plank", "gx-invented"));

        assertThat(invented.getStatus()).isEqualTo(400);
        assertThat(invented.getContentAsString()).contains("Esercizio sconosciuto");
        assertThat(count("own_routine")).isZero();

        read(save(ID, BODY.replace("t-plank", "gx-front-plank")));
        // Saved while known, then gone from Hevy: the routine can still be saved, and so can another with it.
        read(save(ID, BODY));
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        read(save(ID, BODY));
        read(save("44444444-4444-4444-4444-444444444444", BODY));
    }

    @Test
    void importCopiesEachStoredRoutineOnceAndSkipsHiddenAndArchivedOnes() throws Exception {
        stored("ROUTINE_FOLDER", "7", "{\"id\": 7, \"title\": \"Ipertrofia\", \"index\": 0}");
        stored("ROUTINE_FOLDER", "9", "{\"id\": 9, \"title\": \"Archivio\", \"index\": 1}");
        stored("ROUTINE", "kept", hevy("kept", "7"));
        stored("ROUTINE", "hidden", hevy("hidden", "null"));
        stored("ROUTINE", "archived", hevy("archived", "9"));
        jdbc.sql("""
                INSERT INTO routine_archive (id, user_id, routine_id, title, payload, archived_at, hidden_at)
                VALUES (gen_random_uuid(), ?, 'hidden', 'x', CAST('{}' AS jsonb), now(), now())
                """).param(properties.userId()).update();

        JsonNode result = read(send(post("/api/own-routines/import")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}")));
        assertThat(result.path("imported").asInt()).isEqualTo(1);
        // Over Ghisa's limits (5000 kg): the result names what was copied only in part.
        assertThat(result.path("cut")).hasSize(1);
        assertThat(importNow()).isZero();

        JsonNode routine = read(send(get("/api/own-routines"))).get(0);
        assertThat(routine.path("sourceHevyId").asString()).isEqualTo("kept");
        assertThat(routine.path("title").asString()).hasSize(200);
        assertThat(routine.path("folder").asString()).isEqualTo("Ipertrofia");
        JsonNode exercise = routine.path("exercises").get(0);
        assertThat(exercise.path("restSeconds").asInt()).isEqualTo(3600);
        assertThat(exercise.path("notes").asString()).isEqualTo("uno\ndue");
        assertThat(exercise.path("sets").get(0).path("type").asString()).isEqualTo("normal");
        assertThat(exercise.path("sets").get(0).path("reps").asInt()).isEqualTo(6);
        assertThat(exercise.path("sets").get(0).path("repsMax").asInt()).isEqualTo(8);
        assertThat(exercise.path("sets").get(0).path("weightKg").isNull()).isTrue();

        // What was imported can be saved again as it is, and an edit does not lose where it came from.
        String id = routine.path("id").asString();
        assertThat(read(save(id, routine.toString())).path("sourceHevyId").asString())
                .isEqualTo("kept");
        assertThat(importNow()).isZero();
    }

    @Test
    void aPutBasedOnAnOldOrDeletedVersionIs409AndChangesNothing() throws Exception {
        String read = read(save(ID, BODY)).path("updatedAt").asString();
        assertThat(save(ID, expecting(read, "Seconda")).getStatus()).isEqualTo(200);

        MockHttpServletResponse stale = save(ID, expecting(read, "Vecchia"));
        assertThat(stale.getStatus()).isEqualTo(409);
        assertThat(stale.getContentAsString()).contains("La scheda");
        assertThat(read(send(get("/api/own-routines"))).get(0).path("title").asString())
                .isEqualTo("Seconda");

        send(delete("/api/own-routines/" + ID));
        assertThat(save(ID, expecting(read, "Rinata")).getStatus()).isEqualTo(409);
        assertThat(count("own_routine")).isZero();
    }

    @Test
    void anUnreadableHevyRoutineIsSkippedAndTheOthersImported() throws Exception {
        stored("ROUTINE", "good", hevy("good", "null"));
        stored("ROUTINE", "broken", hevy("broken", "null").replace("exercise_template_id", "something_else"));
        stored("ROUTINE", "blank", hevy("blank", "null").replace("t-bench", " "));

        JsonNode result = read(send(post("/api/own-routines/import")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}")));

        assertThat(result.path("imported").asInt()).isEqualTo(1);
        assertThat(result.path("skipped").asInt()).isEqualTo(2);
        assertThat(count("own_routine")).isEqualTo(1);
    }

    @Test
    void theLimitMessagesAreInItalian() throws Exception {
        assertThat(save(ID, "{\"title\": \"x\", \"exercises\": [" + exercises(51) + "]}")
                        .getContentAsString())
                .contains("Esercizi: da 0 a 50");
        assertThat(save(ID, BODY.replace("80", "1001")).getContentAsString()).contains("Peso: da 0 a 1000 kg");
        assertThat(save(ID, "nope").getContentAsString()).contains("non è una scheda");
    }

    @Test
    void aRepRangeIsStoredAndMustHaveAMinimumNotAboveIt() throws Exception {
        for (String set :
                new String[] {"\"reps\": 8, \"repsMax\": 7", "\"repsMax\": 12", "\"reps\": 8, \"repsMax\": 1001"}) {
            assertThat(save(ID, BODY.replace("\"reps\": 5", set)).getStatus())
                    .as(set)
                    .isEqualTo(400);
        }
        assertThat(count("own_routine")).isZero();

        read(save(ID, BODY.replace("\"reps\": 5", "\"reps\": 8, \"repsMax\": 12")));
        JsonNode sets = read(send(get("/api/own-routines")))
                .get(0)
                .path("exercises")
                .get(0)
                .path("sets");

        assertThat(sets.get(1).path("repsMax").asInt()).isEqualTo(12);
        // A body without the field, as an older client sends it, is one number of reps.
        assertThat(sets.get(0).path("repsMax").isNull()).isTrue();
    }

    @Test
    void theImportSaysWhichRoutinesLostSupersetsOrCustomMetrics() throws Exception {
        String plain = hevy("plain", "null").replace("9999", "90").replace("5000", "50");
        stored("ROUTINE", "plain", plain.replace("t".repeat(300), "Semplice"));
        stored(
                "ROUTINE",
                "superset",
                plain.replace("\"plain\"", "\"superset\"")
                        .replace("t".repeat(300), "Superserie")
                        .replace("\"index\": 0, \"title\"", "\"superset_id\": 1, \"title\""));
        stored(
                "ROUTINE",
                "metric",
                plain.replace("\"plain\"", "\"metric\"")
                        .replace("t".repeat(300), "Misura")
                        .replace("\"weight_kg\"", "\"custom_metric\": 3, \"weight_kg\""));

        JsonNode result = read(send(post("/api/own-routines/import")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}")));

        assertThat(result.path("imported").asInt()).isEqualTo(3);
        assertThat(result.path("cut")).extracting(JsonNode::asString).containsExactlyInAnyOrder("Superserie", "Misura");
    }

    private static String expecting(String updatedAt, String title) {
        return BODY.replace(
                "\"title\": \"Spinta\"", "\"expectedUpdatedAt\": \"" + updatedAt + "\", \"title\": \"" + title + "\"");
    }

    private static String hevy(String id, String folder) {
        return """
                {"id": "%s", "title": "%s", "folder_id": %s, "updated_at": "2026-12-01T10:00:00Z", "exercises": [
                  {"index": 0, "title": "Panca", "exercise_template_id": "t-bench", "rest_seconds": 9999,
                   "pinned_notes": [{"content": "uno"}, {"content": "due"}],
                   "sets": [{"index": 0, "type": "strange", "weight_kg": 5000, "rep_range": {"start": 6, "end": 8}}]}]}
                """.formatted(id, "t".repeat(300), folder);
    }

    private static String exercises(int count) {
        return String.join(
                ",",
                java.util.Collections.nCopies(count, "{\"templateId\": \"t-bench\", \"title\": \"a\", \"sets\": []}"));
    }

    private void stored(String kind, String id, String json) {
        jdbc.sql("""
                INSERT INTO hevy_resource_raw (user_id, kind, hevy_id, payload, synced_at)
                VALUES (?, ?, ?, CAST(? AS jsonb), now())
                """).params(properties.userId(), kind, id, json).update();
    }

    private int importNow() throws Exception {
        return read(send(post("/api/own-routines/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}")))
                .path("imported")
                .asInt();
    }

    private MockHttpServletResponse save(String id, String body) throws Exception {
        return send(put("/api/own-routines/" + id)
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
}
