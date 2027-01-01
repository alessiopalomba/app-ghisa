package io.github.alessiopalomba.ghisa.controller.profile;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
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

/** The athlete profile (ADR 0026) end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class ProfileControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String FULL =
            "{\"goal\": \"  forza  \", \"birthYear\": 1990, \"sex\": \"OTHER\", \"heightCm\": 175,"
                    + " \"trainingYears\": 0, \"daysPerWeek\": 3, \"minutesPerSession\": 60, \"equipment\": \"manubri\","
                    + " \"healthNotes\": \"nessuna\", \"preferences\": \"   \"}";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyTable() {
        jdbc.sql("DELETE FROM athlete_profile").update();
    }

    @Test
    void isEmptyThenSavedTrimmedThenReplacedThenDeleted() throws Exception {
        assertThat(json(send("GET", null)).path("goal").isNull()).isTrue();

        JsonNode saved = json(send("PUT", FULL));
        assertThat(saved.path("goal").asString()).isEqualTo("forza");
        assertThat(saved.path("preferences").isNull()).isTrue();
        JsonNode read = json(send("GET", null));
        assertThat(read).isEqualTo(saved);
        assertThat(read.path("birthYear").asInt()).isEqualTo(1990);
        assertThat(read.path("sex").asString()).isEqualTo("OTHER");
        assertThat(read.path("heightCm").asInt()).isEqualTo(175);
        assertThat(read.path("trainingYears").asInt(-1)).isZero();
        assertThat(read.path("daysPerWeek").asInt()).isEqualTo(3);
        assertThat(read.path("minutesPerSession").asInt()).isEqualTo(60);
        assertThat(read.path("equipment").asString()).isEqualTo("manubri");
        assertThat(read.path("healthNotes").asString()).isEqualTo("nessuna");

        send("PUT", "{\"heightCm\": 180}");
        assertThat(json(send("GET", null)).path("goal").isNull()).isTrue();

        assertThat(send("DELETE", null).statusCode()).isEqualTo(204);
        assertThat(json(send("GET", null)).path("heightCm").isNull()).isTrue();
        assertThat(send("DELETE", null).statusCode()).isEqualTo(204);
    }

    @Test
    void refusesValuesOutOfRangeAndKeepsTheLimits() throws Exception {
        // The server counts the year in UTC: around New Year the local one differs.
        int youngest = java.time.Year.now(java.time.ZoneOffset.UTC).getValue() - 10;
        for (String ok : new String[] {
            "{\"birthYear\": 1920}",
            "{\"birthYear\": " + youngest + "}",
            "{\"heightCm\": 100}",
            "{\"heightCm\": 250}",
            "{\"daysPerWeek\": 7}",
            "{\"goal\": \"" + "a".repeat(300) + "\"}"
        }) {
            assertThat(send("PUT", ok).statusCode()).as(ok).isEqualTo(200);
        }
        for (String bad : new String[] {
            "{\"birthYear\": 1919}",
            "{\"birthYear\": " + (youngest + 1) + "}",
            "{\"heightCm\": 99}",
            "{\"heightCm\": 251}",
            "{\"trainingYears\": -1}",
            "{\"daysPerWeek\": 0}",
            "{\"minutesPerSession\": 301}",
            "{\"goal\": \"" + "a".repeat(301) + "\"}",
            "{\"equipment\": \"" + "a".repeat(501) + "\"}",
            "{\"healthNotes\": \"" + "a".repeat(1001) + "\"}",
            "{\"preferences\": \"" + "a".repeat(1001) + "\"}"
        }) {
            assertThat(send("PUT", bad).statusCode()).as(bad).isEqualTo(400);
        }
    }

    private static JsonNode json(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        return JSON.readTree(response.body());
    }

    private HttpResponse<String> send(String method, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/profile"))
                .header("Content-Type", "application/json")
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t")
                .method(
                        method,
                        body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
