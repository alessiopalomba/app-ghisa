package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class LocalHostFilterTests {

    private final LocalHostFilter filter = new LocalHostFilter(
            new SecurityProperties(List.of("127.0.0.1", "localhost", "[::1]", "Ghisa.Home"), false, "", "", true));

    private int statusFor(String uri, String host) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", uri);
        request.setRequestURI(uri);
        if (host != null) {
            request.addHeader("Host", host);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return chain.getRequest() == null ? response.getStatus() : 200;
    }

    @Test
    void loopbackNamesAreAcceptedWithOrWithoutPort() throws Exception {
        assertThat(statusFor("/api/summary", "127.0.0.1:8080")).isEqualTo(200);
        assertThat(statusFor("/api/summary", "localhost")).isEqualTo(200);
        assertThat(statusFor("/api/summary", "LOCALHOST:5173")).isEqualTo(200);
        assertThat(statusFor("/api/summary", "[::1]:8080")).isEqualTo(200);
        assertThat(statusFor("/api/summary", "[::1]")).isEqualTo(200);
    }

    @Test
    void configuredNamesAreMatchedIgnoringCase() throws Exception {
        assertThat(statusFor("/api/summary", "ghisa.home:8080")).isEqualTo(200);
    }

    @Test
    void anyOtherHostIsRefusedAsDnsRebindingWouldSendIt() throws Exception {
        assertThat(statusFor("/api/summary", "evil.example:8080")).isEqualTo(403);
        assertThat(statusFor("/api/summary", "127.0.0.1.evil.example")).isEqualTo(403);
        assertThat(statusFor("/api/injuries", "192.168.1.20:8080")).isEqualTo(403);
        assertThat(statusFor("/api/summary", "[::2]")).isEqualTo(403);
    }

    @Test
    void anEncodedPathToTheApiIsCheckedToo() throws Exception {
        assertThat(statusFor("/%61pi/summary", "evil.example")).isEqualTo(403);
        assertThat(statusFor("/a%70%69/injuries", "evil.example")).isEqualTo(403);
    }

    @Test
    void aMissingOrBrokenHostIsRefused() throws Exception {
        assertThat(statusFor("/api/summary", null)).isEqualTo(403);
        assertThat(statusFor("/api/summary", "[::1")).isEqualTo(403);
    }

    @Test
    void pathsOutsideTheApiAreNotChecked() throws Exception {
        assertThat(statusFor("/actuator/health", "evil.example")).isEqualTo(200);
        assertThat(statusFor("/apiary", "evil.example")).isEqualTo(200);
    }

    @Test
    void thePortIsStrippedOnlyAfterTheHostName() {
        assertThat(LocalHostFilter.hostWithoutPort("a:1")).isEqualTo("a");
        assertThat(LocalHostFilter.hostWithoutPort(" B ")).isEqualTo("b");
        assertThat(LocalHostFilter.hostWithoutPort("[::1]:80")).isEqualTo("[::1]");
        assertThat(LocalHostFilter.hostWithoutPort(null)).isEmpty();
    }
}
