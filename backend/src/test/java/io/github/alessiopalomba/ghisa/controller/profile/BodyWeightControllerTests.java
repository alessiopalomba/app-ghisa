package io.github.alessiopalomba.ghisa.controller.profile;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import io.github.alessiopalomba.ghisa.controller.coach.CoachData;
import io.github.alessiopalomba.ghisa.service.coach.context.ChatContextService;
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

/** The weight typed in the app, end to end: real HTTP, real Postgres, invented data. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class BodyWeightControllerTests {

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private CoachData coachData;

    @Autowired
    private ChatContextService context;

    @BeforeEach
    void emptyTable() {
        jdbc.sql("DELETE FROM health_day").update();
    }

    @Test
    void theLastWeightOfTheDayIsShownAndReachesTheCoach() throws Exception {
        assertThat(post("{\"weightKg\": 74}").statusCode()).isEqualTo(204);
        assertThat(post("{\"weightKg\": 72.5}").statusCode()).isEqualTo(204);

        assertThat(get("/api/measurements").body())
                .contains("\"weight_kg\":72.5")
                .doesNotContain("74");
        assertThat(context.context(coachData.get())).contains("weight_kg 72.5");
    }

    @Test
    void keepsTheSleepThePhoneSentForTheSameDay() throws Exception {
        post("{\"weightKg\": 74}");
        jdbc.sql("UPDATE health_day SET sleep_minutes = 400").update();

        post("{\"weightKg\": 72.5}");

        assertThat(jdbc.sql("SELECT sleep_minutes FROM health_day")
                        .query(Integer.class)
                        .single())
                .isEqualTo(400);
    }

    @Test
    void refusesAMissingOrImpossibleWeight() throws Exception {
        for (String ok : new String[] {"{\"weightKg\": 30}", "{\"weightKg\": 300}"}) {
            assertThat(post(ok).statusCode()).as(ok).isEqualTo(204);
        }
        for (String bad : new String[] {
            "{}", "{\"weightKg\": 29.9}", "{\"weightKg\": 300.1}", "{\"weightKg\": \"NaN\"}", "{\"weightKg\": \"x\"}"
        }) {
            assertThat(post(bad).statusCode()).as(bad).isEqualTo(400);
        }
        assertThat(post("{\"weightKg\": 70}", "?zone=Nowhere").statusCode()).isEqualTo(400);
    }

    private HttpResponse<String> post(String body) throws Exception {
        return post(body, "");
    }

    private HttpResponse<String> post(String body, String query) throws Exception {
        return send(HttpRequest.newBuilder(uri("/api/body-weight" + query))
                .header("Content-Type", "application/json")
                .header("Cookie", "XSRF-TOKEN=t")
                .header("X-XSRF-TOKEN", "t")
                .POST(HttpRequest.BodyPublishers.ofString(body)));
    }

    private HttpResponse<String> get(String path) throws Exception {
        return send(HttpRequest.newBuilder(uri(path)));
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private static HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
