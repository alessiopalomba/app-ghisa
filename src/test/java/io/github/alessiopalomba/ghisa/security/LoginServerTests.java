package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** What only a real server shows: cookies and the Location header. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "ghisa.security.login=true",
        "ghisa.security.google-client-id=test-id",
        "ghisa.security.google-client-secret=test-secret"})
@Import(TestcontainersConfiguration.class)
class LoginServerTests {

    @LocalServerPort
    private int port;

    private HttpResponse<Void> get(String path) throws IOException, InterruptedException {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).build(),
                    HttpResponse.BodyHandlers.discarding());
        }
    }

    @Test
    void anAnonymousRequestOpensNoSession() throws Exception {
        for (String path : new String[] {"/api/me", "/api/workouts", "/qualcosa"}) {
            HttpResponse<Void> answer = get(path);

            assertThat(answer.statusCode()).isEqualTo(401);
            assertThat(answer.headers().allValues("Set-Cookie")).noneMatch(cookie -> cookie.contains("JSESSIONID"));
        }
    }

    @Test
    void aFailedLoginRedirectsWithoutNamingTheScheme() throws Exception {
        assertThat(get("/api/auth/callback/google?code=x&state=y").headers().firstValue("Location"))
                .contains("/?accesso=negato");
    }
}
