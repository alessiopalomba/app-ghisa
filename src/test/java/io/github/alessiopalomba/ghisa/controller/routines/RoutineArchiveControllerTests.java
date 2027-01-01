package io.github.alessiopalomba.ghisa.controller.routines;

import static org.assertj.core.api.Assertions.assertThat;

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
 * Leaving Hevy (ADR 0036): after the import the plan, the week and the archive work on Ghisa's own routines. The fake
 * Hevy gets no expectation: any request to it fails the test, as if Hevy were unreachable.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({HevyRows.class, TestcontainersConfiguration.class, FakeHevyConfiguration.class})
class RoutineArchiveControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String SESSION = "88888888-8888-8888-8888-888888888888";

    @LocalServerPort
    private int port;

    @Autowired
    private FakeHevyConfiguration.FakeHevy hevy;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevyRows resources;

    private String planId;
    private String phaseId;

    @BeforeEach
    void aPlanAndAProgramWithOneHevyRoutine() throws Exception {
        hevy.server().reset();
        for (String table : new String[] {
            "routine_archive",
            "own_routine",
            "dismissed_hevy_routine",
            "weekly_session",
            "plan_phase",
            "training_plan",
            "hevy_resource_raw"
        }) {
            jdbc.sql("DELETE FROM " + table).update();
        }
        storeRoutine(RoutineTestData.ID, "Invented lower day");
        JsonNode plan = read(
                send(
                        "POST",
                        "/api/plans",
                        "{\"name\": \"Due\", \"goal\": \"massa\", \"daysPerWeek\": 4, \"phases\": ["
                                + "{\"kind\": \"ACCUMULATION\", \"name\": \"A\", \"weeks\": 4}, "
                                + "{\"kind\": \"DELOAD\", \"name\": \"B\", \"weeks\": 1}]}"),
                201);
        planId = plan.path("id").asString();
        phaseId = plan.path("phases").get(0).path("id").asString();
        link(phaseId, RoutineTestData.ID);
        read(
                send(
                        "PUT",
                        "/api/week/schedule",
                        "{\"sessions\": [{\"id\": \"" + SESSION
                                + "\", \"weekday\": null, \"time\": \"18:00\", \"kind\":"
                                + " \"ROUTINE\", \"routineId\": \"" + RoutineTestData.ID + "\"}]}"),
                200);
    }

    @Test
    void importMovesEveryReferenceOntoTheCopyAndASecondRunChangesNothing() throws Exception {
        link(phaseId, "not-imported");
        assertThat(read(send("GET", "/api/own-routines/pending", null), 200)
                        .path("count")
                        .asInt())
                .isEqualTo(1);

        assertThat(importNow()).isEqualTo(1);

        String own = ownId();
        assertThat(phaseRoutines(0)).containsExactly(own, "not-imported");
        assertThat(programRoutine()).isEqualTo(own);
        JsonNode item =
                read(send("GET", "/api/week/agenda", null), 200).path("items").get(0);
        assertThat(item.path("title").asString()).isEqualTo("Invented lower day");
        String plan = send("GET", "/api/plans/active", null).body();
        assertThat(importNow()).isZero();
        assertThat(send("GET", "/api/plans/active", null).body()).isEqualTo(plan);
        assertThat(programRoutine()).isEqualTo(own);
        assertThat(read(send("GET", "/api/own-routines/pending", null), 200)
                        .path("count")
                        .asInt())
                .isZero();
        hevy.server().verify();
    }

    @Test
    void aReferenceAlreadyCoveredByTheCopyIsNotListedTwice() throws Exception {
        importNow();
        link(phaseId, RoutineTestData.ID);
        assertThat(phaseRoutines(0)).hasSize(2);

        importNow();

        assertThat(phaseRoutines(0)).containsExactly(ownId());
    }

    @Test
    void anArchivedRoutineIsOfferedOnlyByTheArchiveAndCanBeRestored() throws Exception {
        importNow();
        String own = ownId();

        JsonNode result = read(send("POST", "/api/plans/" + planId + "/phases/" + phaseId + "/archive", null), 200);

        assertThat(result.path("titles").get(0).asString()).isEqualTo("Invented lower day");
        assertThat(read(send("GET", "/api/own-routines", null), 200)).isEmpty();
        JsonNode archived = read(send("GET", "/api/own-routines/archived", null), 200);
        assertThat(archived).hasSize(1);
        assertThat(archived.get(0).path("routine").path("id").asString()).isEqualTo(own);
        assertThat(archived.get(0).path("archivedAt").asString()).isNotBlank();
        assertThat(read(send("GET", "/api/week/agenda", null), 200).path("items"))
                .noneMatch(i -> "Invented lower day".equals(i.path("title").asString("")));
        assertThat(importNow()).as("not copied again").isZero();

        // Saving the content of an archived routine does not take it out of the archive.
        read(send("PUT", "/api/own-routines/" + own, "{\"title\": \"Nuovo nome\", \"exercises\": []}"), 200);
        assertThat(read(send("GET", "/api/own-routines", null), 200)).isEmpty();

        assertThat(send("POST", "/api/own-routines/" + own + "/restore", "{}").statusCode())
                .isEqualTo(204);
        assertThat(read(send("GET", "/api/own-routines", null), 200)).hasSize(1);
        assertThat(send("POST", "/api/own-routines/" + own + "/archive", "{}").statusCode())
                .isEqualTo(204);
        assertThat(read(send("GET", "/api/own-routines/archived", null), 200)).hasSize(1);
        hevy.server().verify();
    }

    @Test
    void aWholeFolderIsArchivedByItsName() throws Exception {
        read(
                send(
                        "PUT",
                        "/api/own-routines/" + SESSION,
                        "{\"title\": \"Spinta\", \"folder\": \"Forza\", \"exercises\": []}"),
                200);

        assertThat(read(send("POST", "/api/own-routines/folder-archive", "{\"folder\": \"Forza\"}"), 200)
                        .path("titles"))
                .hasSize(1);
        assertThat(send("POST", "/api/own-routines/folder-archive", "{\"folder\": \"Forza\"}")
                        .statusCode())
                .as("nothing left in it")
                .isEqualTo(404);
        assertThat(send("POST", "/api/own-routines/folder-archive", "{}").statusCode())
                .isEqualTo(404);
    }

    @Test
    void passingOnClosesThePhaseAndArchivesItsRoutinesButNotTheOnesTheNextPhaseHas() throws Exception {
        storeRoutine("r-0002", "Shared day");
        link(phaseId, "r-0002");
        link(
                read(send("GET", "/api/plans/active", null), 200)
                        .path("phases")
                        .get(1)
                        .path("id")
                        .asString(),
                "r-0002");
        importNow();

        JsonNode result = read(send("POST", "/api/plans/" + planId + "/advance", null), 200);

        assertThat(result.path("titles")).extracting(JsonNode::asString).containsExactly("Invented lower day");
        JsonNode phases = read(send("GET", "/api/plans/active", null), 200).path("phases");
        assertThat(phases.get(0).path("state").asString()).isEqualTo("ENDED");
        assertThat(read(send("GET", "/api/own-routines", null), 200))
                .extracting(r -> r.path("title").asString())
                .containsExactly("Shared day");
        hevy.server().verify();
    }

    @Test
    void passingOnFromTheLastPhaseEndsThePlan() throws Exception {
        importNow();
        read(send("POST", "/api/plans/" + planId + "/advance", null), 200);
        jdbc.sql("UPDATE plan_phase SET closed_on = closed_on - 1").update();

        read(send("POST", "/api/plans/" + planId + "/advance", null), 200);

        assertThat(send("GET", "/api/plans/active", null).statusCode()).isEqualTo(404);
    }

    @Test
    void aPhaseWithRoutinesStillOnlyOnHevyIsNeitherPassedNorArchived() throws Exception {
        for (String path : new String[] {
            "/api/plans/" + planId + "/advance", "/api/plans/" + planId + "/phases/" + phaseId + "/archive"
        }) {
            HttpResponse<String> refused = send("POST", path, null);
            assertThat(refused.statusCode()).as(path).isEqualTo(409);
            assertThat(refused.body()).contains("Porta le schede in Ghisa");
        }
        assertThat(read(send("GET", "/api/plans/active", null), 200)
                        .path("phases")
                        .get(0)
                        .path("state")
                        .asString())
                .isEqualTo("CURRENT");

        importNow();

        read(send("POST", "/api/plans/" + planId + "/advance", null), 200);
    }

    @Test
    void archivingAPhaseWithoutRoutinesLeavesARoutineMadeInGhisaAlone() throws Exception {
        read(
                send(
                        "PUT",
                        "/api/own-routines/" + java.util.UUID.randomUUID(),
                        "{\"title\": \"Mia\", \"exercises\": []}"),
                200);
        String empty = read(send("GET", "/api/plans/active", null), 200)
                .path("phases")
                .get(1)
                .path("id")
                .asString();

        JsonNode result = read(send("POST", "/api/plans/" + planId + "/phases/" + empty + "/archive", null), 200);

        assertThat(result.path("titles")).isEmpty();
        assertThat(read(send("GET", "/api/own-routines", null), 200)).hasSize(1);
    }

    @Test
    void anUnknownPlanPhaseOrRoutineIsNotFound() throws Exception {
        String unknown = "00000000-0000-0000-0000-000000000009";
        for (String path : new String[] {
            "/api/plans/" + unknown + "/advance",
            "/api/plans/" + planId + "/phases/" + unknown + "/archive",
            "/api/own-routines/" + unknown + "/archive",
            "/api/own-routines/" + unknown + "/restore"
        }) {
            assertThat(send("POST", path, "{}").statusCode()).as(path).isEqualTo(404);
        }
    }

    @Test
    void beforeTheImportThePlanAndTheProgramKeepTheirHevyRoutines() throws Exception {
        JsonNode pending = read(send("GET", "/api/own-routines/pending", null), 200);
        JsonNode item =
                read(send("GET", "/api/week/agenda", null), 200).path("items").get(0);

        assertThat(pending.path("referenced")).extracting(JsonNode::asString).containsExactly(RoutineTestData.ID);
        assertThat(pending.path("routines").get(0).path("title").asString()).isEqualTo("Invented lower day");
        assertThat(item.path("title").asString()).isEqualTo("Invented lower day");
        assertThat(item.path("session").path("routineId").asString()).isEqualTo(RoutineTestData.ID);
    }

    @Test
    void aDeletedCopyIsNotImportedAgainAndLeavesThePlanAndTheProgram() throws Exception {
        importNow();

        assertThat(send("DELETE", "/api/own-routines/" + ownId(), null).statusCode())
                .isEqualTo(204);

        assertThat(read(send("GET", "/api/own-routines/pending", null), 200)
                        .path("count")
                        .asInt())
                .isZero();
        assertThat(importNow()).isZero();
        assertThat(phaseRoutines(0)).isEmpty();
        assertThat(read(send("GET", "/api/week/schedule", null), 200).path("sessions"))
                .isEmpty();
    }

    @Test
    void aFolderThatDiffersOnlyByCaseIsAnotherFolder() throws Exception {
        for (String folder : new String[] {"Demo", "demo"}) {
            read(
                    send(
                            "PUT",
                            "/api/own-routines/" + java.util.UUID.randomUUID(),
                            "{\"title\": \"In " + folder + "\", \"folder\": \"" + folder + "\", \"exercises\": []}"),
                    200);
        }

        read(send("POST", "/api/own-routines/folder-archive", "{\"folder\": \"Demo\"}"), 200);

        assertThat(read(send("GET", "/api/own-routines", null), 200))
                .extracting(r -> r.path("folder").asString())
                .containsExactly("demo");
    }

    private void storeRoutine(String id, String title) {
        resources.storeOne(
                HevyResourceKind.ROUTINE,
                new HevyResourceDto(
                        id, RoutineTestData.READ_AT, RoutineTestData.routine(id, title, RoutineTestData.READ_AT)));
    }

    private void link(String phase, String routine) throws Exception {
        read(
                send(
                        "POST",
                        "/api/plans/" + planId + "/phases/" + phase + "/routines",
                        "{\"routineId\": \"" + routine + "\"}"),
                200);
    }

    private int importNow() throws Exception {
        return read(send("POST", "/api/own-routines/import", "{}"), 200)
                .path("imported")
                .asInt();
    }

    private String ownId() throws Exception {
        return read(send("GET", "/api/own-routines", null), 200)
                .get(0)
                .path("id")
                .asString();
    }

    private java.util.List<String> phaseRoutines(int index) throws Exception {
        return read(send("GET", "/api/plans/active", null), 200)
                .path("phases")
                .get(index)
                .path("routineIds")
                .valueStream()
                .map(JsonNode::asString)
                .toList();
    }

    private String programRoutine() throws Exception {
        return read(send("GET", "/api/week/schedule", null), 200)
                .path("sessions")
                .get(0)
                .path("routineId")
                .asString();
    }

    private static JsonNode read(HttpResponse<String> response, int status) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        return JSON.readTree(response.body());
    }

    private long copies() {
        return jdbc.sql("SELECT count(*) FROM routine_archive")
                .query(Long.class)
                .single();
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
