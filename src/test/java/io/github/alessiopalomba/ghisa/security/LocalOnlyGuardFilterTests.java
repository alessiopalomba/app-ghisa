package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** With no login, only direct requests from this machine pass: a proxy would make everything look local (ADR 0021). */
class LocalOnlyGuardFilterTests {

    private final LocalOnlyGuardFilter filter = new LocalOnlyGuardFilter();

    private int statusFor(String remoteAddress, String... headerNameAndValue) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/me");
        request.setRemoteAddr(remoteAddress);
        for (int i = 0; i < headerNameAndValue.length; i += 2) {
            request.addHeader(headerNameAndValue[i], headerNameAndValue[i + 1]);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return chain.getRequest() == null ? response.getStatus() : 200;
    }

    @ParameterizedTest
    @ValueSource(strings = {"127.0.0.1", "127.5.5.5", "::1", "0:0:0:0:0:0:0:1"})
    void aDirectRequestFromThisMachinePasses(String address) throws Exception {
        assertThat(statusFor(address)).isEqualTo(200);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {"203.0.113.9", "192.168.1.20", "10.0.0.2", "2001:db8::1", "", "localhost", "not an address"})
    void anythingNotLoopbackIsRefused(String address) throws Exception {
        assertThat(statusFor(address)).isEqualTo(403);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "Forwarded",
                "X-Forwarded-For",
                "X-Forwarded-Host",
                "X-Forwarded-Proto",
                "X-Forwarded-Port",
                "X-Real-IP"
            })
    void aRequestThroughAProxyIsRefusedEvenFromThisMachine(String header) throws Exception {
        assertThat(statusFor("127.0.0.1", header, "x")).isEqualTo(403);
    }

    @Test
    void aMissingAddressIsRefused() {
        assertThat(LocalOnlyGuardFilter.isLoopback(null)).isFalse();
    }
}
