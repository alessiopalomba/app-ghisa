package io.github.alessiopalomba.ghisa.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.List;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Used only when the login is off (development). With no login, the only protection is that the app is reachable from
 * this machine alone. A proxy on this machine (Tailscale, a tunnel) would break that without anyone noticing, so a
 * request is refused if it carries a forwarding header or does not come from a loopback address (ADR 0021).
 */
public class LocalOnlyGuardFilter extends OncePerRequestFilter {

    private static final List<String> PROXY_HEADERS = List.of(
            "Forwarded", "X-Forwarded-For", "X-Forwarded-Host", "X-Forwarded-Proto", "X-Forwarded-Port", "X-Real-IP");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (cameThroughAProxy(request) || !isLoopback(request.getRemoteAddr())) {
            response.sendError(
                    HttpServletResponse.SC_FORBIDDEN, "Login is off: only direct requests from this machine");
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean cameThroughAProxy(HttpServletRequest request) {
        return PROXY_HEADERS.stream().anyMatch(header -> request.getHeader(header) != null);
    }

    static boolean isLoopback(String address) {
        // Only an IP address as written: a name would be looked up on the network.
        if (address == null || !address.matches("[0-9a-fA-F:.]+")) {
            return false;
        }
        try {
            return InetAddress.getByName(address).isLoopbackAddress();
        } catch (UnknownHostException e) {
            return false;
        }
    }
}
