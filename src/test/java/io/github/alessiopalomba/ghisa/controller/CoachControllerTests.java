package io.github.alessiopalomba.ghisa.controller;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Chat and injury advice end to end: real HTTP and Postgres, but a fake Claude Code process (invented answers). */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, CoachControllerTests.FakeClaude.class})
class CoachControllerTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Europe/Rome"));

    /** What the fake process was given, and what it answers next. */
    static final class FakeRunner extends CommandRunner {
        final List<String> stdins = new CopyOnWriteArrayList<>();
        volatile String answer = "{\"result\": \"Riposa e ricomincia piano.\", \"total_cost_usd\": 0.05}";
        volatile int exitCode = 0;

        @Override
        Result run(List<String> command, String stdin, Path workDir, Duration timeout, Set<String> removedEnv) {
            stdins.add(stdin);
            return new Result(exitCode, answer);
        }
    }

    @TestConfiguration
    static class FakeClaude {
        @Bean
        @Primary
        FakeRunner fakeRunner() {
            return new FakeRunner();
        }
    }

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private FakeRunner runner;

    @BeforeEach
    void reset() {
        jdbc.sql("DELETE FROM injury").update();
        jdbc.sql("DELETE FROM hevy_workout_raw").update();
        jdbc.sql("DELETE FROM hevy_resource_raw").update();
        runner.stdins.clear();
        runner.exitCode = 0;
        runner.answer = "{\"result\": \"Riposa e ricomincia piano.\", \"total_cost_usd\": 0.05}";
    }

    private static final String ADVICE_TEXT = "{\"estimatedDays\": 12, \"rationale\": \"Stima generale.\", \"canResume\": \"CAREFULLY\", "
            + "\"returnPlan\": [\"Cammina\", \"Leg curl leggero\"], \"avoid\": [\"Stacco rumeno\"], \"warnings\": [\"Dolore forte\"]}";

    private String createInjury() throws Exception {
        String body = "{\"bodyArea\": \"gamba destra\", \"kind\": \"MUSCLE\", \"status\": \"ACTIVE\", \"muscleGroups\": [\"hamstrings\"],"
                + " \"currentCondition\": \"cammino bene\", \"startedOn\": \"" + TODAY + "\"}";
        return JSON.readTree(send("POST", "/api/injuries", body, "application/json").body()).path("id").asString();
    }

    @Test
    void chatSendsTheContextAndTheConversationToClaudeAndReturnsItsReply() throws Exception {
        createInjury();

        HttpResponse<String> response = send("POST", "/api/chat",
                "{\"messages\": [{\"role\": \"user\", \"content\": \"Posso fare squat?\"}]}", "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode reply = JSON.readTree(response.body());
        assertThat(reply.path("reply").asString()).isEqualTo("Riposa e ricomincia piano.");
        assertThat(reply.path("costUsd").asDouble()).isEqualTo(0.05);
        assertThat(runner.stdins).singleElement().satisfies(stdin -> assertThat(stdin)
                .contains("DATA DI OGGI: " + TODAY, "- gamba destra (MUSCLE, ACTIVE)", "Come sta ora: cammino bene",
                        "Utente: Posso fare squat?"));
    }

    @Test
    void chatRefusesABadConversationWithoutCallingClaude() throws Exception {
        assertThat(send("POST", "/api/chat", "{\"messages\": []}", "application/json").statusCode()).isEqualTo(400);
        assertThat(send("POST", "/api/chat", "{\"messages\": [{\"role\": \"system\", \"content\": \"x\"}]}", "application/json")
                .statusCode()).isEqualTo(400);
        assertThat(send("POST", "/api/chat", "{}", "application/json").statusCode()).isEqualTo(400);
        assertThat(send("POST", "/api/chat", "{\"messages\": [{\"role\": \"user\", \"content\": \"x\"}]}", "text/plain")
                .statusCode()).as("not JSON").isEqualTo(415);
        assertThat(runner.stdins).isEmpty();
    }

    @Test
    void adviceReturnsTheCheckedAnswerWithOurDisclaimer() throws Exception {
        String id = createInjury();
        runner.answer = JSON.writeValueAsString(java.util.Map.of("result", ADVICE_TEXT, "total_cost_usd", 0.1));

        HttpResponse<String> response = send("POST", "/api/injuries/" + id + "/advice", "{}", "application/json");

        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode advice = JSON.readTree(response.body());
        assertThat(advice.path("estimatedDays").asInt()).isEqualTo(12);
        assertThat(advice.path("canResume").asString()).isEqualTo("CAREFULLY");
        assertThat(advice.path("returnPlan")).hasSize(2);
        assertThat(advice.path("avoid").get(0).asString()).isEqualTo("Stacco rumeno");
        assertThat(advice.path("disclaimer").asString()).contains("Non è una valutazione medica");
        assertThat(runner.stdins.getFirst()).contains("«gamba destra»", "SOLO con un oggetto JSON");
    }

    @Test
    void adviceForAnUnknownInjuryIs404AndNothingIsAsked() throws Exception {
        assertThat(send("POST", "/api/injuries/00000000-0000-0000-0000-000000000009/advice", "{}", "application/json")
                .statusCode()).isEqualTo(404);
        assertThat(runner.stdins).isEmpty();
    }

    @Test
    void whenClaudeFailsOrAnswersBadlyTheUserGets503WithAMessage() throws Exception {
        String id = createInjury();
        runner.exitCode = 1;
        HttpResponse<String> failed = send("POST", "/api/chat", "{\"messages\": [{\"role\": \"user\", \"content\": \"x\"}]}", "application/json")
                ;
        assertThat(failed.statusCode()).isEqualTo(503);
        assertThat(JSON.readTree(failed.body()).path("message").asString()).contains("codice 1");
        runner.exitCode = 0;
        runner.answer = "{\"result\": \"non è json\"}";
        assertThat(send("POST", "/api/injuries/" + id + "/advice", "{}", "application/json").statusCode()).isEqualTo(503);
    }

    private HttpResponse<String> send(String method, String path, String body, String contentType) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Content-Type", contentType).method(method, HttpRequest.BodyPublishers.ofString(body)).build();
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }
}
