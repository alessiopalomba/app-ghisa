package io.github.alessiopalomba.ghisa.controller.profile;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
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

/** Wake-up and meal times (ADR 0034) end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class DayTimeControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyTables() {
        jdbc.sql("DELETE FROM wake_time").update();
        jdbc.sql("DELETE FROM meal_time").update();
    }

    @Test
    void areEmptyThenSavedInOrderOfTimeThenReplaced() throws Exception {
        assertThat(json(send("GET", null)).path("meals").size()).isZero();
        assertThat(json(send("GET", null)).path("wakeTime").isNull()).isTrue();

        send("PUT", """
                {"wakeTime": "07:00", "meals": [{"name": "Cena", "time": "20:00"}, {"name": " Pranzo ", "time": "13:00"}]}
                """);
        JsonNode read = json(send("GET", null));
        assertThat(read.path("wakeTime").asString()).startsWith("07:00");
        assertThat(read.path("meals").path(0).path("name").asString()).isEqualTo("Pranzo");
        assertThat(read.path("meals").path(1).path("time").asString()).startsWith("20:00");

        send("PUT", "{\"meals\": []}");
        assertThat(json(send("GET", null)).path("meals").size()).isZero();
        assertThat(json(send("GET", null)).path("wakeTime").isNull()).isTrue();
    }

    @Test
    void refusesWhatIsNotAMealAndKeepsWhatWasThere() throws Exception {
        send("PUT", "{\"meals\": [{\"name\": \"Pranzo\", \"time\": \"13:00\"}]}");
        String eleven = "{\"name\": \"a\", \"time\": \"10:00\"},".repeat(10) + "{\"name\": \"a\", \"time\": \"10:00\"}";

        for (String body : List.of(
                "{}",
                "{\"meals\": [null]}",
                "{\"meals\": [{\"name\": \"a\\u0000\", \"time\": \"10:00\"}]}",
                "{\"meals\": [{\"name\": \"  \", \"time\": \"10:00\"}]}",
                "{\"meals\": [{\"name\": \"a\"}]}",
                "{\"meals\": [{\"name\": \"a\", \"time\": \"25:00\"}]}",
                "{\"meals\": [{\"name\": \"" + "a".repeat(51) + "\", \"time\": \"10:00\"}]}",
                "{\"meals\": [" + eleven + "]}")) {
            assertThat(send("PUT", body).statusCode()).as(body).isEqualTo(400);
        }

        assertThat(json(send("GET", null)).path("meals").size()).isEqualTo(1);
    }

    private HttpResponse<String> send(String method, String body) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            HttpRequest.Builder request = HttpRequest.newBuilder(
                            URI.create("http://127.0.0.1:" + port + "/api/day-times"))
                    .header("Content-Type", "application/json");
            if (body == null) {
                request.GET();
            } else {
                String token = "test-token";
                request.header("Cookie", "XSRF-TOKEN=" + token)
                        .header("X-XSRF-TOKEN", token)
                        .method(method, HttpRequest.BodyPublishers.ofString(body));
            }
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }

    private static JsonNode json(HttpResponse<String> response) {
        assertThat(response.statusCode()).isEqualTo(200);
        return JSON.readTree(response.body());
    }
}
