package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;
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
 * Archiving a plan phase end to end (ADR 0020): real HTTP and Postgres, write switched on, Hevy replaced by a mock server
 * (invented data). The mock server fails the test on any request nobody expected.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, FakeHevyConfiguration.class})
@TestPropertySource(properties = "ghisa.write.enabled=true")
class RoutineArchiveControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ROUTINE_URL = FakeHevyConfiguration.BASE + "/v1/routines/" + RoutineTestData.ID;
    private static final String FOLDERS_URL = FakeHevyConfiguration.BASE + "/v1/routine_folders";

    @LocalServerPort
    private int port;

    @Autowired
    private FakeHevyConfiguration.FakeHevy hevy;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevyResourceSyncService resources;

    private String archivePath;

    @BeforeEach
    void aPlanWithOneRoutineInItsPhase() throws Exception {
        hevy.server().reset();
        for (String table :
                new String[] {"routine_archive", "plan_phase", "training_plan", "hevy_write_audit", "hevy_resource_raw"
                }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
        storeRoutine(7);
        JsonNode plan = JSON.readTree(send(
                        "POST",
                        "/api/plans",
                        "{\"name\": \"Anno\", \"goal\": \"massa\", \"daysPerWeek\": 4, \"phases\": "
                                + "[{\"kind\": \"ACCUMULATION\", \"name\": \"A\", \"weeks\": 4, \"notes\": \"n\"}]}")
                .body());
        String phase = plan.path("phases").get(0).path("id").asString();
        archivePath = "/api/plans/" + plan.path("id").asString() + "/phases/" + phase + "/archive";
        send(
                "POST",
                "/api/plans/" + plan.path("id").asString() + "/phases/" + phase + "/routines",
                "{\"routineId\": \"" + RoutineTestData.ID + "\"}");
    }

    private void storeRoutine(long folderId) {
        String json = RoutineTestData.routine("Invented lower day", RoutineTestData.READ_AT)
                .replace("\"folder_id\": 7", "\"folder_id\": " + folderId);
        resources.storeOne(
                HevyResourceKind.ROUTINE, new HevyResourceDto(RoutineTestData.ID, RoutineTestData.READ_AT, json));
    }

    private void hevyHasTheRoutineInFolder(long folderId) {
        String json = RoutineTestData.routine("Invented lower day", RoutineTestData.READ_AT)
                .replace("\"folder_id\": 7", "\"folder_id\": " + folderId);
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"routine\": " + json + "}", MediaType.APPLICATION_JSON));
    }

    private void hevyCreatesTheArchiveFolder(long id) {
        hevy.server()
                .expect(requestTo(FOLDERS_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.CREATED)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"routine_folder\": {\"id\": " + id + ", \"title\": \"Archivio\"}}"));
    }

    private AtomicReference<String> hevyMovesTheRoutine(long folderId) {
        AtomicReference<String> sent = new AtomicReference<>();
        String json = RoutineTestData.routine("Invented lower day", RoutineTestData.WRITTEN_AT)
                .replace("\"folder_id\": 7", "\"folder_id\": " + folderId);
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(request -> sent.set(((MockClientHttpRequest) request).getBodyAsString()))
                .andRespond(withSuccess("{\"routine\": " + json + "}", MediaType.APPLICATION_JSON));
        return sent;
    }

    private long copies() {
        return jdbc.sql("SELECT count(*) FROM routine_archive")
                .query(Long.class)
                .single();
    }

    @Test
    void archivingKeepsACopyCreatesTheFolderAndMovesTheRoutine() throws Exception {
        hevyCreatesTheArchiveFolder(42);
        hevyHasTheRoutineInFolder(7);
        AtomicReference<String> sent = hevyMovesTheRoutine(42);

        HttpResponse<String> response = send("POST", archivePath, null);

        assertThat(response.statusCode()).isEqualTo(200);
        hevy.server().verify();
        JsonNode result = JSON.readTree(response.body());
        assertThat(result.path("folderId").asLong()).isEqualTo(42);
        assertThat(result.path("routines").get(0).path("movedOnHevy").asBoolean())
                .isTrue();
        assertThat(JSON.readTree(sent.get()).path("routine").path("folder_id").asLong())
                .isEqualTo(42);
        assertThat(copies()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT payload ->> 'title' FROM routine_archive")
                        .query(String.class)
                        .single())
                .isEqualTo("Invented lower day");
        assertThat(jdbc.sql("SELECT moved_on_hevy_at IS NOT NULL FROM routine_archive")
                        .query(Boolean.class)
                        .single())
                .isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_write_audit WHERE completed_at IS NOT NULL")
                        .query(Long.class)
                        .single())
                .as("the folder and the move")
                .isEqualTo(2);
        JsonNode listed =
                JSON.readTree(send("GET", "/api/routine-archive", null).body());
        assertThat(listed).hasSize(1);
        assertThat(listed.get(0).path("title").asString()).isEqualTo("Invented lower day");
        assertThat(listed.get(0).path("movedOnHevy").asBoolean()).isTrue();
        assertThat(listed.get(0).path("exercises")).isNotEmpty();
    }

    @Test
    void anExistingArchiveFolderIsReusedAndARoutineAlreadyThereIsNotSentAgain() throws Exception {
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto("42", null, "{\"id\": 42, \"title\": \"archivio\", \"index\": 0}"));
        hevyHasTheRoutineInFolder(42);

        HttpResponse<String> response = send("POST", archivePath, null);

        assertThat(response.statusCode()).isEqualTo(200);
        hevy.server().verify();
        assertThat(JSON.readTree(response.body())
                        .path("routines")
                        .get(0)
                        .path("movedOnHevy")
                        .asBoolean())
                .isTrue();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_write_audit")
                        .query(Long.class)
                        .single())
                .isZero();
        assertThat(copies()).isEqualTo(1);
    }

    @Test
    void ifHevyRefusesTheMoveTheCopyStaysAndTheButtonCanBePressedAgain() throws Exception {
        hevyCreatesTheArchiveFolder(42);
        hevyHasTheRoutineInFolder(7);
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .body("{\"error\": \"internal detail\"}")
                        .contentType(MediaType.APPLICATION_JSON));

        HttpResponse<String> response = send("POST", archivePath, null);

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode item = JSON.readTree(response.body()).path("routines").get(0);
        assertThat(item.path("movedOnHevy").asBoolean()).isFalse();
        assertThat(item.path("message").asString()).contains("Copia salvata").doesNotContain("internal detail");
        assertThat(copies()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT moved_on_hevy_at IS NULL FROM routine_archive")
                        .query(Boolean.class)
                        .single())
                .isTrue();

        // The retry finds the folder (stored when it was created) and keeps the first copy.
        hevy.server().verify();
        hevy.server().reset();
        hevyHasTheRoutineInFolder(7);
        hevyMovesTheRoutine(42);
        assertThat(JSON.readTree(send("POST", archivePath, null).body())
                        .path("routines")
                        .get(0)
                        .path("movedOnHevy")
                        .asBoolean())
                .isTrue();
        assertThat(copies()).as("one copy per routine").isEqualTo(1);
        assertThat(jdbc.sql("SELECT moved_on_hevy_at IS NOT NULL FROM routine_archive")
                        .query(Boolean.class)
                        .single())
                .isTrue();
    }

    @Test
    void aRoutineChangedOnHevyMeanwhileStopsTheMoveWithTheCopyKept() throws Exception {
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto("42", null, "{\"id\": 42, \"title\": \"Archivio\", \"index\": 0}"));
        hevy.server().expect(requestTo(ROUTINE_URL)).andRespond(withStatus(HttpStatus.NOT_FOUND));

        JsonNode item = JSON.readTree(send("POST", archivePath, null).body())
                .path("routines")
                .get(0);

        assertThat(item.path("movedOnHevy").asBoolean()).isFalse();
        assertThat(copies()).isEqualTo(1);
    }

    @Test
    void aRoutineNotStoredHereIsReportedAndNothingIsSent() throws Exception {
        jdbc.sql("DELETE FROM hevy_resource_raw").update();

        JsonNode item = JSON.readTree(send("POST", archivePath, null).body())
                .path("routines")
                .get(0);

        assertThat(item.path("movedOnHevy").asBoolean()).isFalse();
        assertThat(item.path("message").asString()).contains("cancellata su Hevy", "sincronizza");
        assertThat(copies()).isZero();
        hevy.server().verify();
    }

    @Test
    void anUnknownPhaseIsNotFoundAndOnlyJsonFreePostsAreAccepted() throws Exception {
        assertThat(send(
                                "POST",
                                archivePath.replaceFirst(
                                        "/phases/[^/]+/", "/phases/00000000-0000-0000-0000-000000000009/"),
                                null)
                        .statusCode())
                .isEqualTo(404);
        assertThat(copies()).isZero();
        hevy.server().verify();
    }

    private void storeFolder(long id, String title) {
        resources.storeOne(
                HevyResourceKind.ROUTINE_FOLDER,
                new HevyResourceDto(
                        String.valueOf(id), null, "{\"id\": " + id + ", \"title\": \"" + title + "\", \"index\": 0}"));
    }

    @Test
    void aWholeFolderIsArchivedAndTheCopiesRememberItsName() throws Exception {
        storeFolder(7, "Rientro");
        hevyCreatesTheArchiveFolder(42);
        hevyHasTheRoutineInFolder(7);
        hevyMovesTheRoutine(42);

        HttpResponse<String> response = send("POST", "/api/routine-folders/7/archive", null);

        assertThat(response.statusCode()).isEqualTo(200);
        hevy.server().verify();
        assertThat(JSON.readTree(response.body())
                        .path("routines")
                        .get(0)
                        .path("movedOnHevy")
                        .asBoolean())
                .isTrue();
        assertThat(jdbc.sql("SELECT folder_title FROM routine_archive")
                        .query(String.class)
                        .single())
                .isEqualTo("Rientro");
        assertThat(JSON.readTree(send("GET", "/api/routine-archive", null).body())
                        .get(0)
                        .path("folderTitle")
                        .asString())
                .isEqualTo("Rientro");
    }

    @Test
    void anUnknownEmptyOrArchiveFolderIsRefusedAndNothingIsSent() throws Exception {
        storeFolder(8, "Vuota");
        storeFolder(42, "Archivio");

        assertThat(send("POST", "/api/routine-folders/99/archive", null).statusCode())
                .as("unknown")
                .isEqualTo(404);
        assertThat(send("POST", "/api/routine-folders/8/archive", null).statusCode())
                .as("no routines")
                .isEqualTo(404);
        assertThat(send("POST", "/api/routine-folders/42/archive", null).statusCode())
                .as("the archive itself")
                .isEqualTo(400);
        assertThat(copies()).isZero();
        hevy.server().verify();
    }

    /** A plan of two phases with the routine linked to the first one; returns the plan. */
    private JsonNode twoPhasePlan() throws Exception {
        JsonNode plan = JSON.readTree(send(
                        "POST",
                        "/api/plans",
                        "{\"name\": \"Due\", \"goal\": \"massa\", \"daysPerWeek\": 4, \"phases\": ["
                                + "{\"kind\": \"ACCUMULATION\", \"name\": \"A\", \"weeks\": 4, \"notes\": \"n\"}, "
                                + "{\"kind\": \"DELOAD\", \"name\": \"B\", \"weeks\": 1, \"notes\": \"n\"}]}")
                .body());
        send(
                "POST",
                "/api/plans/" + plan.path("id").asString() + "/phases/"
                        + plan.path("phases").get(0).path("id").asString() + "/routines",
                "{\"routineId\": \"" + RoutineTestData.ID + "\"}");
        return plan;
    }

    private JsonNode activePlan() throws Exception {
        return JSON.readTree(send("GET", "/api/plans/active", null).body());
    }

    @Test
    void passingOnArchivesThePhaseThenClosesItAndTheNextOneStartsTomorrow() throws Exception {
        JsonNode plan = twoPhasePlan();
        hevyCreatesTheArchiveFolder(42);
        hevyHasTheRoutineInFolder(7);
        hevyMovesTheRoutine(42);

        HttpResponse<String> response =
                send("POST", "/api/plans/" + plan.path("id").asString() + "/advance", null);

        assertThat(response.statusCode()).isEqualTo(200);
        hevy.server().verify();
        JsonNode answer = JSON.readTree(response.body());
        assertThat(answer.path("advanced").asBoolean()).isTrue();
        assertThat(answer.path("archive")
                        .path("routines")
                        .get(0)
                        .path("movedOnHevy")
                        .asBoolean())
                .isTrue();
        JsonNode phases = activePlan().path("phases");
        assertThat(phases.get(0).path("state").asString()).isEqualTo("ENDED");
        assertThat(phases.get(0).path("endsOn").asString())
                .isEqualTo(java.time.LocalDate.now(java.time.ZoneId.of("Europe/Rome"))
                        .toString());
        assertThat(phases.get(1).path("state").asString()).isEqualTo("UPCOMING");
        assertThat(phases.get(1).path("startsOn").asString())
                .isEqualTo(java.time.LocalDate.now(java.time.ZoneId.of("Europe/Rome"))
                        .plusDays(1)
                        .toString());
        assertThat(copies()).isEqualTo(1);
        java.util.List<String> codes = new java.util.ArrayList<>();
        JSON.readTree(send("GET", "/api/summary", null).body())
                .path("signals")
                .forEach(sig -> codes.add(sig.path("code").asString()));
        assertThat(codes).as("the next phase is announced").contains("PHASE_STARTING");
    }

    @Test
    void ifTheMoveFailsThePhaseStaysTheOneFollowed() throws Exception {
        JsonNode plan = twoPhasePlan();
        hevyCreatesTheArchiveFolder(42);
        hevyHasTheRoutineInFolder(7);
        hevy.server()
                .expect(requestTo(ROUTINE_URL))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST));

        JsonNode answer =
                JSON.readTree(send("POST", "/api/plans/" + plan.path("id").asString() + "/advance", null)
                        .body());

        assertThat(answer.path("advanced").asBoolean()).isFalse();
        assertThat(activePlan().path("phases").get(0).path("state").asString()).isEqualTo("CURRENT");
        assertThat(copies()).as("the copy is kept").isEqualTo(1);
    }

    @Test
    void aRoutineGoneFromHevyDoesNotBlockPassingOn() throws Exception {
        JsonNode plan = twoPhasePlan();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();

        JsonNode answer =
                JSON.readTree(send("POST", "/api/plans/" + plan.path("id").asString() + "/advance", null)
                        .body());

        assertThat(answer.path("advanced").asBoolean()).isTrue();
        assertThat(answer.path("archive").path("routines").get(0).path("gone").asBoolean())
                .isTrue();
        assertThat(activePlan().path("phases").get(0).path("state").asString()).isEqualTo("ENDED");
        hevy.server().verify();
    }

    @Test
    void passingOnFromTheLastPhaseEndsThePlan() throws Exception {
        JsonNode plan = JSON.readTree(send("GET", "/api/plans/active", null).body());
        jdbc.sql("DELETE FROM hevy_resource_raw").update();

        JsonNode answer =
                JSON.readTree(send("POST", "/api/plans/" + plan.path("id").asString() + "/advance", null)
                        .body());

        assertThat(answer.path("advanced").asBoolean()).isTrue();
        assertThat(send("GET", "/api/plans/active", null).statusCode())
                .as("no active plan: the next one is made")
                .isEqualTo(404);
        assertThat(jdbc.sql("SELECT count(*) FROM training_plan WHERE status = 'ENDED'")
                        .query(Long.class)
                        .single())
                .isEqualTo(1);
    }

    @Test
    void anUnknownPlanIsNotFoundAndNothingIsSent() throws Exception {
        assertThat(send("POST", "/api/plans/00000000-0000-0000-0000-000000000009/advance", null)
                        .statusCode())
                .isEqualTo(404);
        hevy.server().verify();
    }

    @Test
    void hidingARoutineKeepsACopyAndNeverCallsHevy() throws Exception {
        String hide = "/api/routines/" + RoutineTestData.ID + "/hide";

        assertThat(send("POST", hide, null).statusCode()).isEqualTo(204);
        assertThat(send("POST", hide, null).statusCode()).isEqualTo(204);

        hevy.server().verify();
        assertThat(copies()).isEqualTo(1);
        JsonNode entry =
                JSON.readTree(send("GET", "/api/routine-archive", null).body()).get(0);
        assertThat(entry.path("hiddenInGhisa").asBoolean()).isTrue();
        assertThat(entry.path("movedOnHevy").asBoolean()).isFalse();
        assertThat(entry.path("exercises").size()).isPositive();
    }

    @Test
    void hidingARoutineWeDoNotHaveIsRefused() throws Exception {
        assertThat(send("POST", "/api/routines/nope/hide", null).statusCode()).isEqualTo(404);
        assertThat(copies()).isZero();
    }

    @Test
    void deletingACopyRemovesItForGoodAndTheRoutineShowsAgain() throws Exception {
        send("POST", "/api/routines/" + RoutineTestData.ID + "/hide", null);
        String id = JSON.readTree(send("GET", "/api/routine-archive", null).body())
                .get(0)
                .path("id")
                .asString();

        assertThat(send("DELETE", "/api/routine-archive/" + id, null).statusCode())
                .isEqualTo(204);

        assertThat(copies()).isZero();
        assertThat(JSON.readTree(send("GET", "/api/routine-archive", null).body())
                        .size())
                .isZero();
        assertThat(send("DELETE", "/api/routine-archive/" + id, null).statusCode())
                .isEqualTo(404);
        hevy.server().verify();
    }

    private HttpResponse<String> send(String method, String path, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t");
        if (body != null) {
            builder.header("Content-Type", "application/json");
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
