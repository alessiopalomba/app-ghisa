package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.model.HevyResourceKind;
import io.github.alessiopalomba.ghisa.model.dto.HevyResourceDto;
import io.github.alessiopalomba.ghisa.service.HevyResourceSyncService;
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
import tools.jackson.databind.json.JsonMapper;

/** Without the write switch (the default) a routine can be read but never changed, and Hevy is never called. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, FakeHevyConfiguration.class})
class RoutineWriteDisabledTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private FakeHevyConfiguration.FakeHevy hevy;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private HevyResourceSyncService resources;

    @BeforeEach
    void storeARoutine() {
        hevy.server().reset();
        jdbc.sql("DELETE FROM hevy_write_audit").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        resources.storeOne(
                HevyResourceKind.ROUTINE,
                new HevyResourceDto(
                        RoutineTestData.ID,
                        RoutineTestData.READ_AT,
                        RoutineTestData.routine("Invented lower day", RoutineTestData.READ_AT)));
    }

    @Test
    void updateIsRefusedBeforeAnythingElseHappens() throws Exception {
        HttpResponse<String> response =
                send("PUT", "/api/routines/r-0001", RoutineTestData.requestBody("Gambe A", RoutineTestData.READ_AT));

        assertThat(response.statusCode()).isEqualTo(403);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("ghisa.write.enabled");
        hevy.server().verify();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_write_audit")
                        .query(Long.class)
                        .single())
                .isZero();
        assertThat(jdbc.sql("SELECT payload ->> 'title' FROM hevy_resource_raw")
                        .query(String.class)
                        .single())
                .isEqualTo("Invented lower day");
    }

    @Test
    void creationIsRefusedToo() throws Exception {
        HttpResponse<String> response =
                send("POST", "/api/routines", RoutineTestData.requestBody("Nuova", RoutineTestData.READ_AT));

        assertThat(response.statusCode()).isEqualTo(403);
        hevy.server().verify();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_write_audit")
                        .query(Long.class)
                        .single())
                .isZero();
    }

    @Test
    void creatingAProgramIsRefusedToo() throws Exception {
        HttpResponse<String> response = send(
                "POST",
                "/api/routine-programs",
                "{\"folderTitle\": \"Rientro\", \"routines\": ["
                        + RoutineTestData.requestBody("Giorno 1", RoutineTestData.READ_AT) + "]}");

        assertThat(response.statusCode()).isEqualTo(403);
        hevy.server().verify();
        assertThat(jdbc.sql("SELECT count(*) FROM hevy_write_audit")
                        .query(Long.class)
                        .single())
                .isZero();
    }

    @Test
    void readingStillWorks() throws Exception {
        assertThat(send("GET", "/api/routines/r-0001", null).statusCode()).isEqualTo(200);
    }

    @Test
    void syncNowNeedsTheHevyKey() throws Exception {
        HttpResponse<String> response = send("POST", "/api/sync", "{}");

        assertThat(response.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(response.body()).path("message").asString()).contains("HEVY_API_KEY");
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
