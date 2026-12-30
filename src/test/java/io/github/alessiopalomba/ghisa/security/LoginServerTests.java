package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.TestcontainersConfiguration;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** What only a real server shows: cookies and the Location header. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "ghisa.security.login=true",
            "ghisa.security.google-client-id=test-id",
            "ghisa.security.google-client-secret=test-secret"
        })
@Import({TestcontainersConfiguration.class, LoginServerTests.Sessions.class})
class LoginServerTests {

    private static final List<HttpSession> sessions = new CopyOnWriteArrayList<>();

    /** Sees the sessions the server creates. */
    @TestConfiguration(proxyBeanMethods = false)
    static class Sessions {

        @Bean
        HttpSessionListener seen() {
            return new HttpSessionListener() {
                @Override
                public void sessionCreated(HttpSessionEvent event) {
                    sessions.add(event.getSession());
                }
            };
        }
    }

    @LocalServerPort
    private int port;

    private HttpResponse<Void> get(String path) throws IOException, InterruptedException {
        try (HttpClient client = HttpClient.newHttpClient()) {
            return client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                            .build(),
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
    void theSessionOfALoginUnderWayIsShort() throws Exception {
        sessions.clear();
        get("/api/auth/google");

        assertThat(sessions)
                .singleElement()
                .satisfies(
                        session -> assertThat(session.getMaxInactiveInterval()).isEqualTo(600));
    }

    @Test
    void theSessionGetsItsNormalLengthBackAfterTheLogin() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();

        LoginSecurityConfig.afterLogin(Duration.ofDays(14)).onAuthenticationSuccess(request, response, null);

        assertThat(request.getSession().getMaxInactiveInterval()).isEqualTo(14 * 24 * 3600);
        assertThat(response.getRedirectedUrl()).isEqualTo("/");
    }

    @Test
    void aFailedLoginRedirectsWithoutNamingTheScheme() throws Exception {
        assertThat(get("/api/auth/callback/google?code=x&state=y").headers().firstValue("Location"))
                .contains("/?accesso=negato");
    }
}
