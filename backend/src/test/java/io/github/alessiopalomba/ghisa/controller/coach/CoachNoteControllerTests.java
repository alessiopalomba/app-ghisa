package io.github.alessiopalomba.ghisa.controller.coach;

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

/** The coach's notes (ADR 0026) end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class CoachNoteControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @BeforeEach
    void emptyTable() {
        jdbc.sql("DELETE FROM coach_note").update();
    }

    @Test
    void savesListsAndDeletesANote() throws Exception {
        HttpResponse<String> created = add("  dorme   poco \\n la notte ");
        assertThat(created.statusCode()).isEqualTo(201);
        String id = JSON.readTree(created.body()).path("id").asString();

        JsonNode list = JSON.readTree(send("GET", "", null).body());
        assertThat(list).hasSize(1);
        assertThat(list.get(0).path("text").asString()).isEqualTo("dorme poco la notte");
        assertThat(list.get(0).path("createdAt").asString()).isNotBlank();

        assertThat(send("DELETE", "/" + id, null).statusCode()).isEqualTo(204);
        assertThat(JSON.readTree(send("GET", "", null).body())).isEmpty();
        assertThat(send("DELETE", "/" + id, null).statusCode()).isEqualTo(404);
    }

    @Test
    void refusesEmptyTooLongAndTooManyNotes() throws Exception {
        assertThat(add("   ").statusCode()).isEqualTo(400);
        assertThat(send("POST", "", "{}").statusCode()).isEqualTo(400);
        assertThat(add("a".repeat(201)).statusCode()).isEqualTo(400);
        assertThat(add("a".repeat(200)).statusCode()).isEqualTo(201);
        for (int i = 1; i < 30; i++) {
            assertThat(add("nota " + i).statusCode()).isEqualTo(201);
        }
        assertThat(add("di troppo").statusCode()).isEqualTo(400);
    }

    private HttpResponse<String> add(String text) throws Exception {
        return send("POST", "", "{\"text\": \"" + text + "\"}");
    }

    private HttpResponse<String> send(String method, String path, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(
                        URI.create("http://127.0.0.1:" + port + "/api/coach-notes" + path))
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
