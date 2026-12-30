package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.service.HevyResourceSyncService;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Editing a routine end to end (ADR 0018): real HTTP and Postgres, write switched on, Hevy replaced by a mock server
 * (invented data). The mock server fails the test on any request nobody expected, so "no call to Hevy" is checked too.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, FakeHevyConfiguration.class})
@TestPropertySource(properties = "ghisa.write.enabled=true")
class RoutineControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ROUTINE_URL = FakeHevyConfiguration.BASE + "/v1/routines/" + RoutineTestData.ID;

    @LocalServerPort
    private int port;

    @Autowired
    private FakeHevyConfiguration.FakeHevy hevy;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevyResourceSyncService resources;

    @BeforeEach
    void storeTheUsersData() {
        hevy.server().reset();
        jdbc.sql("DELETE FROM hevy_write_audit").update();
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

    private void hevyHasTheRoutine(String title, Instant updatedAt) {
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "{\"routine\": " + RoutineTestData.routine(title, updatedAt) + "}",
                        MediaType.APPLICATION_JSON));
    }

    private AtomicReference<String> hevyAcceptsTheUpdate(String title, Instant updatedAt) {
        AtomicReference<String> sent = new AtomicReference<>();
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header("Content-Type", MediaType.APPLICATION_JSON_VALUE))
                .andExpect(request -> sent.set(((MockClientHttpRequest) request).getBodyAsString()))
                .andRespond(withSuccess(
                        "{\"routine\": " + RoutineTestData.routine(title, updatedAt) + "}",
                        MediaType.APPLICATION_JSON));
        return sent;
    }

    private long auditRows() {
        return jdbc.sql("SELECT count(*) FROM hevy_write_audit")
                .query(Long.class)
                .single();
    }

    private String storedTitle() {
        return jdbc.sql(
                        "SELECT payload ->> 'title' FROM hevy_resource_raw WHERE kind = 'ROUTINE' AND hevy_id = 'r-0001'")
                .query(String.class)
                .single();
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
    void foldersAreListedInHevyOrderAndAProgramFolderIsKnownRightAway() throws Exception {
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

        hevyCreatesTheFolder(42, "Nuova");
        hevyCreatesTheDay("r-0002", "Giorno 1");
        send("POST", "/api/routine-programs", programBody("Nuova", null, "Giorno 1"), "application/json");

        assertThat(JSON.readTree(send("GET", "/api/routine-folders", null, null).body()))
                .extracting(f -> f.path("title").asString())
                .contains("Nuova");
    }

    @Test
    void anUnknownRoutineOrAStrangeIdIsNotFound() throws Exception {
        assertThat(send("GET", "/api/routines/r-9999", null, null).statusCode()).isEqualTo(404);
        assertThat(send("GET", "/api/routines/r.0001", null, null).statusCode()).isEqualTo(404);
        assertThat(send(
                                "PUT",
                                "/api/routines/r%2F1",
                                RoutineTestData.requestBody("A", RoutineTestData.READ_AT),
                                "application/json")
                        .statusCode())
                .as("an id with a slash never reaches the Hevy URL")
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

        assertThat(templates).hasSize(2);
        assertThat(templates.findValuesAsString("id")).containsExactlyInAnyOrder("tmpl-squat", "tmpl-bench");
    }

    @Test
    void updateChecksHevyThenLogsThenSendsThenStoresTheAnswer() throws Exception {
        hevyHasTheRoutine("Invented lower day", RoutineTestData.READ_AT);
        AtomicReference<String> sent = hevyAcceptsTheUpdate("Gambe A", RoutineTestData.WRITTEN_AT);

        HttpResponse<String> response = send(
                "PUT",
                "/api/routines/r-0001",
                RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        hevy.server().verify();
        JsonNode answer = JSON.readTree(response.body());
        assertThat(answer.path("title").asString()).isEqualTo("Gambe A");
        assertThat(answer.path("updatedAt").asString()).isEqualTo("2026-12-23T12:00:00Z");
        JsonNode body = JSON.readTree(sent.get()).path("routine");
        assertThat(body.path("title").asString()).isEqualTo("Gambe A");
        assertThat(body.path("folder_id").asLong())
                .as("the routine stays in its folder (7 on Hevy)")
                .isEqualTo(7);
        JsonNode exercise = body.path("exercises").get(0);
        assertThat(exercise.path("rest_seconds").asInt()).isEqualTo(150);
        assertThat(exercise.path("sets")).hasSize(3);
        assertThat(exercise.path("pinned_notes").get(0).path("content").asString())
                .isEqualTo("Pausa in buca");
        assertThat(storedTitle()).as("Hevy's answer is now our copy").isEqualTo("Gambe A");
        assertThat(jdbc.sql("SELECT hevy_updated_at FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(java.sql.Timestamp.class)
                        .single()
                        .toInstant())
                .isEqualTo(RoutineTestData.WRITTEN_AT);
        assertThat(auditRows()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT previous_payload ->> 'title' FROM hevy_write_audit")
                        .query(String.class)
                        .single())
                .as("the version Hevy had before")
                .isEqualTo("Invented lower day");
        assertThat(jdbc.sql("SELECT sent_payload -> 'routine' ->> 'title' FROM hevy_write_audit")
                        .query(String.class)
                        .single())
                .isEqualTo("Gambe A");
        assertThat(jdbc.sql("SELECT hevy_updated_before FROM hevy_write_audit")
                        .query(java.sql.Timestamp.class)
                        .single()
                        .toInstant())
                .isEqualTo(RoutineTestData.READ_AT);
        assertThat(jdbc.sql("SELECT hevy_updated_after FROM hevy_write_audit")
                        .query(java.sql.Timestamp.class)
                        .single()
                        .toInstant())
                .isEqualTo(RoutineTestData.WRITTEN_AT);
        assertThat(jdbc.sql("SELECT completed_at IS NOT NULL FROM hevy_write_audit")
                        .query(Boolean.class)
                        .single())
                .isTrue();
    }

    @Test
    void ifHevyChangedMeanwhileNothingIsSentAndTheNewVersionIsStored() throws Exception {
        hevyHasTheRoutine("Changed in the Hevy app", RoutineTestData.CHANGED_ON_HEVY_AT);

        HttpResponse<String> response = send(
                "PUT",
                "/api/routines/r-0001",
                RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(409);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("modificata su Hevy");
        hevy.server().verify();
        assertThat(storedTitle()).as("the user can now edit Hevy's version").isEqualTo("Changed in the Hevy app");
        assertThat(auditRows()).isZero();
    }

    @Test
    void sendingTheSameVersionTwiceStopsTheSecondTime() throws Exception {
        hevyHasTheRoutine("Invented lower day", RoutineTestData.READ_AT);
        hevyAcceptsTheUpdate("Gambe A", RoutineTestData.WRITTEN_AT);
        hevyHasTheRoutine("Gambe A", RoutineTestData.WRITTEN_AT); // what the second click finds on Hevy
        String body = RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT);
        assertThat(send("PUT", "/api/routines/r-0001", body, "application/json").statusCode())
                .isEqualTo(200);

        HttpResponse<String> second = send("PUT", "/api/routines/r-0001", body, "application/json");

        assertThat(second.statusCode())
                .as("the double click does not write twice")
                .isEqualTo(409);
        hevy.server().verify();
        assertThat(auditRows()).isEqualTo(1);
    }

    @Test
    void anInvalidRoutineNeverReachesHevy() throws Exception {
        HttpResponse<String> response = send(
                "PUT",
                "/api/routines/r-0001",
                RoutineTestData.requestBody("  ", RoutineTestData.READ_AT),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("bisogno di un nome");
        hevy.server().verify();
        assertThat(auditRows()).isZero();
    }

    @Test
    void anUnknownExerciseIsRefusedWithAMessageThatSaysWhich() throws Exception {
        String body =
                RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT).replace("tmpl-squat", "tmpl-nope");

        HttpResponse<String> response = send("PUT", "/api/routines/r-0001", body, "application/json");

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(JSON.readTree(response.body()).path("message").asString())
                .contains("Esercizio 1: esercizio sconosciuto");
    }

    @Test
    void theVersionTheUserReadIsRequired() throws Exception {
        String body = "{\"title\": \"A\", \"exercises\": []}";

        assertThat(send("PUT", "/api/routines/r-0001", body, "application/json").statusCode())
                .isEqualTo(400);
    }

    @Test
    void onlyJsonIsAccepted() throws Exception {
        assertThat(send(
                                "PUT",
                                "/api/routines/r-0001",
                                RoutineTestData.requestBody("A", RoutineTestData.READ_AT),
                                "text/plain")
                        .statusCode())
                .isEqualTo(415);
        hevy.server().verify();
    }

    @Test
    void ifHevyRefusesTheUpdateTheAttemptIsStillLoggedAndOurCopyIsKept() throws Exception {
        hevyHasTheRoutine("Invented lower day", RoutineTestData.READ_AT);
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"internal detail\"}")
                        .contentType(MediaType.APPLICATION_JSON));

        HttpResponse<String> response = send(
                "PUT",
                "/api/routines/r-0001",
                RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(502);
        assertThat(response.body())
                .contains("Hevy non ha risposto come previsto")
                .doesNotContain("internal detail");
        assertThat(storedTitle()).isEqualTo("Invented lower day");
        assertThat(auditRows()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT completed_at IS NULL FROM hevy_write_audit")
                        .query(Boolean.class)
                        .single())
                .as("the attempt shows as not completed")
                .isTrue();
    }

    @Test
    void ifHevyNoLongerHasTheRoutineTheUserIsToldToSync() throws Exception {
        hevy.server().expect(requestTo(ROUTINE_URL)).andRespond(withStatus(HttpStatus.NOT_FOUND));

        HttpResponse<String> response = send(
                "PUT",
                "/api/routines/r-0001",
                RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("sincronizza");
        assertThat(auditRows()).isZero();
    }

    private static final String CREATE_URL = FakeHevyConfiguration.BASE + "/v1/routines";

    /** The body of a new routine as the editor sends it: no version, there is none yet. */
    private static String newRoutineBody(String title) {
        return RoutineTestData.requestBody(title, RoutineTestData.READ_AT)
                .replaceFirst("\"expectedUpdatedAt\": \"[^\"]*\", ", "");
    }

    private AtomicReference<String> hevyCreates(String title) {
        AtomicReference<String> sent = new AtomicReference<>();
        hevy.server()
                .expect(requestTo(CREATE_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(request -> sent.set(((MockClientHttpRequest) request).getBodyAsString()))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"routine\": " + RoutineTestData.routine("r-0002", title, RoutineTestData.WRITTEN_AT)
                                + "}"));
        return sent;
    }

    @Test
    void createSendsTheNewRoutineLogsItAndStoresWhatHevyAnswers() throws Exception {
        AtomicReference<String> sent = hevyCreates("Rientro");

        HttpResponse<String> response = send("POST", "/api/routines", newRoutineBody("Rientro"), "application/json");

        assertThat(response.statusCode()).isEqualTo(201);
        hevy.server().verify();
        JsonNode created = JSON.readTree(response.body());
        assertThat(created.path("id").asString()).isEqualTo("r-0002");
        assertThat(created.path("title").asString()).isEqualTo("Rientro");
        JsonNode body = JSON.readTree(sent.get()).path("routine");
        assertThat(body.path("title").asString()).isEqualTo("Rientro");
        assertThat(body.path("exercises")).hasSize(1);
        assertThat(body.has("folder_id"))
                .as("Hevy puts it in the default folder")
                .isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(Long.class)
                        .single())
                .isEqualTo(2);
        assertThat(storedTitle()).as("the other routine is untouched").isEqualTo("Invented lower day");
        assertThat(jdbc.sql("SELECT resource_id FROM hevy_write_audit")
                        .query(String.class)
                        .single())
                .isEqualTo("(new)");
        assertThat(jdbc.sql("SELECT previous_payload::text FROM hevy_write_audit")
                        .query(String.class)
                        .single())
                .isEqualTo("{}");
        assertThat(jdbc.sql("SELECT sent_payload -> 'routine' ->> 'title' FROM hevy_write_audit")
                        .query(String.class)
                        .single())
                .isEqualTo("Rientro");
        assertThat(jdbc.sql("SELECT hevy_updated_before IS NULL FROM hevy_write_audit")
                        .query(Boolean.class)
                        .single())
                .isTrue();
        assertThat(jdbc.sql("SELECT hevy_updated_after FROM hevy_write_audit")
                        .query(java.sql.Timestamp.class)
                        .single()
                        .toInstant())
                .isEqualTo(RoutineTestData.WRITTEN_AT);
        assertThat(jdbc.sql("SELECT completed_at IS NOT NULL FROM hevy_write_audit")
                        .query(Boolean.class)
                        .single())
                .isTrue();
    }

    @Test
    void theSameNewRoutineTwiceInARowIsCreatedOnlyOnce() throws Exception {
        hevyCreates("Doppia");
        assertThat(send("POST", "/api/routines", newRoutineBody("Doppia"), "application/json")
                        .statusCode())
                .isEqualTo(201);

        HttpResponse<String> second = send("POST", "/api/routines", newRoutineBody("Doppia"), "application/json");

        assertThat(second.statusCode()).isEqualTo(409);
        assertThat(JSON.readTree(second.body()).path("message").asString()).contains("già creato");
        hevy.server().verify();
        assertThat(auditRows()).isEqualTo(1);
    }

    @Test
    void aDifferentNewRoutineRightAfterIsAllowed() throws Exception {
        hevyCreates("Prima");
        hevyCreates("Prima B");
        assertThat(send("POST", "/api/routines", newRoutineBody("Prima"), "application/json")
                        .statusCode())
                .isEqualTo(201);

        assertThat(send("POST", "/api/routines", newRoutineBody("Prima B"), "application/json")
                        .statusCode())
                .isEqualTo(201);
        assertThat(auditRows()).isEqualTo(2);
    }

    @Test
    void ifHevyRefusesTheCreationNothingIsStoredAndTheUserMayTryAgain() throws Exception {
        hevy.server()
                .expect(requestTo(CREATE_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"internal detail\"}")
                        .contentType(MediaType.APPLICATION_JSON));
        hevyCreates("Riprova");

        HttpResponse<String> response = send("POST", "/api/routines", newRoutineBody("Riprova"), "application/json");

        assertThat(response.statusCode()).isEqualTo(502);
        assertThat(response.body()).doesNotContain("internal detail");
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
        assertThat(auditRows()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT completed_at IS NULL FROM hevy_write_audit")
                        .query(Boolean.class)
                        .single())
                .isTrue();
        assertThat(send("POST", "/api/routines", newRoutineBody("Riprova"), "application/json")
                        .statusCode())
                .as("a failed creation does not count as a duplicate")
                .isEqualTo(201);
    }

    @Test
    void aRateLimitedCreationIsNotRetriedByTheApp() throws Exception {
        hevy.server()
                .expect(requestTo(CREATE_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        HttpResponse<String> response = send("POST", "/api/routines", newRoutineBody("Limitata"), "application/json");

        assertThat(response.statusCode()).isEqualTo(502);
        hevy.server().verify();
    }

    private static final String FOLDERS_URL = FakeHevyConfiguration.BASE + "/v1/routine_folders";

    private static String programBody(String folderTitle, Long folderId, String... dayTitles) {
        String days = java.util.Arrays.stream(dayTitles)
                .map(RoutineControllerTests::newRoutineBody)
                .collect(java.util.stream.Collectors.joining(","));
        return "{\"folderTitle\": \"" + folderTitle + "\", "
                + (folderId == null ? "" : "\"folderId\": " + folderId + ", ") + "\"routines\": [" + days + "]}";
    }

    private AtomicReference<String> hevyCreatesTheFolder(long id, String title) {
        AtomicReference<String> sent = new AtomicReference<>();
        hevy.server()
                .expect(requestTo(FOLDERS_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(request -> sent.set(((MockClientHttpRequest) request).getBodyAsString()))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"routine_folder\": {\"id\": " + id + ", \"title\": \"" + title + "\"}}"));
        return sent;
    }

    private AtomicReference<String> hevyCreatesTheDay(String id, String title) {
        AtomicReference<String> sent = new AtomicReference<>();
        hevy.server()
                .expect(requestTo(CREATE_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(request -> sent.set(((MockClientHttpRequest) request).getBodyAsString()))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"routine\": " + RoutineTestData.routine(id, title, RoutineTestData.WRITTEN_AT) + "}"));
        return sent;
    }

    @Test
    void aProgramCreatesTheFolderThenEveryDayInsideIt() throws Exception {
        AtomicReference<String> folder = hevyCreatesTheFolder(42, "Rientro");
        AtomicReference<String> first = hevyCreatesTheDay("r-0002", "Giorno 1");
        AtomicReference<String> second = hevyCreatesTheDay("r-0003", "Giorno 2");

        HttpResponse<String> response = send(
                "POST",
                "/api/routine-programs",
                programBody("Rientro", null, "Giorno 1", "Giorno 2"),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(201);
        hevy.server().verify();
        JsonNode created = JSON.readTree(response.body());
        assertThat(created.path("folderId").asLong()).isEqualTo(42);
        assertThat(created.path("folderTitle").asString()).isEqualTo("Rientro");
        assertThat(created.path("results")).hasSize(2);
        assertThat(created.path("results").get(0).path("routine").path("id").asString())
                .isEqualTo("r-0002");
        assertThat(created.path("results").get(1).path("routine").path("id").asString())
                .isEqualTo("r-0003");
        assertThat(created.path("results").get(1).path("error").isNull()).isTrue();
        assertThat(JSON.readTree(folder.get())
                        .path("routine_folder")
                        .path("title")
                        .asString())
                .isEqualTo("Rientro");
        assertThat(JSON.readTree(first.get()).path("routine").path("folder_id").asLong())
                .isEqualTo(42);
        assertThat(JSON.readTree(second.get()).path("routine").path("folder_id").asLong())
                .isEqualTo(42);
        assertThat(jdbc.sql(
                                "SELECT count(*) FROM hevy_write_audit WHERE resource_kind = 'ROUTINE_FOLDER' AND completed_at IS NOT NULL")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
        assertThat(auditRows()).as("the folder and each day").isEqualTo(3);
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_resource_raw WHERE kind = 'ROUTINE'")
                        .query(Long.class)
                        .single())
                .isEqualTo(3);
    }

    @Test
    void aDayThatFailsStopsTheRestAndTheRetryReusesTheFolder() throws Exception {
        hevyCreatesTheFolder(42, "Rientro");
        hevyCreatesTheDay("r-0002", "Giorno 1");
        hevy.server()
                .expect(requestTo(CREATE_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"internal detail\"}")
                        .contentType(MediaType.APPLICATION_JSON));

        HttpResponse<String> response = send(
                "POST",
                "/api/routine-programs",
                programBody("Rientro", null, "Giorno 1", "Giorno 2", "Giorno 3"),
                "application/json");

        assertThat(response.statusCode()).isEqualTo(201);
        assertThat(response.body()).doesNotContain("internal detail");
        hevy.server().verify();
        JsonNode results = JSON.readTree(response.body()).path("results");
        assertThat(results.get(0).path("routine").path("id").asString()).isEqualTo("r-0002");
        assertThat(results.get(1).path("routine").isNull()).isTrue();
        assertThat(results.get(1).path("error").asString()).contains("Hevy non ha risposto");
        assertThat(results.get(2).path("error").asString()).contains("Non provata");
        assertThat(JSON.readTree(response.body()).path("folderId").asLong()).isEqualTo(42);

        hevy.server().reset();
        AtomicReference<String> retried = hevyCreatesTheDay("r-0004", "Giorno 2");
        HttpResponse<String> retry =
                send("POST", "/api/routine-programs", programBody("Rientro", 42L, "Giorno 2"), "application/json");

        assertThat(retry.statusCode()).isEqualTo(201);
        hevy.server().verify();
        assertThat(JSON.readTree(retried.get())
                        .path("routine")
                        .path("folder_id")
                        .asLong())
                .as("no second folder: only the day is sent")
                .isEqualTo(42);
    }

    @Test
    void anInvalidProgramNeverReachesHevy() throws Exception {
        assertThat(send("POST", "/api/routine-programs", programBody("  ", null, "A"), "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/routine-programs", programBody("X".repeat(121), null, "A"), "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/routine-programs",
                                "{\"folderTitle\": \"A\", \"routines\": []}",
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/routine-programs",
                                programBody("A", null, "1", "2", "3", "4", "5", "6", "7", "8"),
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/routine-programs",
                                programBody("A", null, "B").replace("tmpl-squat", "tmpl-nope"),
                                "application/json")
                        .statusCode())
                .as("the first day is not created if another one is invalid")
                .isEqualTo(400);
        hevy.server().verify();
        assertThat(auditRows()).isZero();
    }

    @Test
    void aProgramFolderNameIsTrimmedBeforeItIsSent() throws Exception {
        AtomicReference<String> folder = hevyCreatesTheFolder(7, "Massa");
        hevyCreatesTheDay("r-0002", "Giorno 1");

        HttpResponse<String> response =
                send("POST", "/api/routine-programs", programBody("  Massa  ", null, "Giorno 1"), "application/json");

        assertThat(response.statusCode()).isEqualTo(201);
        assertThat(JSON.readTree(folder.get())
                        .path("routine_folder")
                        .path("title")
                        .asString())
                .isEqualTo("Massa");
        assertThat(JSON.readTree(response.body()).path("folderTitle").asString())
                .isEqualTo("Massa");
    }

    @Test
    void anInvalidNewRoutineNeverReachesHevy() throws Exception {
        assertThat(send("POST", "/api/routines", newRoutineBody("  "), "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send(
                                "POST",
                                "/api/routines",
                                newRoutineBody("A").replace("tmpl-squat", "tmpl-nope"),
                                "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/routines", "{\"title\": \"A\", \"exercises\": []}", "application/json")
                        .statusCode())
                .isEqualTo(400);
        assertThat(send("POST", "/api/routines", newRoutineBody("A"), "text/plain")
                        .statusCode())
                .isEqualTo(415);
        hevy.server().verify();
        assertThat(auditRows()).isZero();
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
