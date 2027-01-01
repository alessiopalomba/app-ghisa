package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Refuses {@code /api} requests whose {@code Host} header is not one of the allowed hosts (see {@link SecurityProperties}). */
@Component
public class LocalHostFilter extends OncePerRequestFilter {

    /** Matches the decoded path, as the controllers do: the raw URI would let {@code /%61pi} through. */
    private final RequestMatcher api = PathPatternRequestMatcher.withDefaults().matcher("/api/**");

    private final List<String> allowedHosts;

    public LocalHostFilter(SecurityProperties properties) {
        this.allowedHosts = properties.allowedHosts().stream()
                .map(h -> h.toLowerCase(Locale.ROOT))
                .toList();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !api.matches(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (allowedHosts.contains(hostWithoutPort(request.getHeader("Host")))) {
            chain.doFilter(request, response);
        } else {
            response.sendError(HttpServletResponse.SC_FORBIDDEN, "Host not allowed");
        }
    }

    /** "127.0.0.1:8080" gives "127.0.0.1"; "[::1]:8080" gives "[::1]"; a missing header gives "". */
    static String hostWithoutPort(String header) {
        if (header == null) {
            return "";
        }
        String host = header.strip().toLowerCase(Locale.ROOT);
        if (host.startsWith("[")) {
            int end = host.indexOf(']');
            return end < 0 ? host : host.substring(0, end + 1);
        }
        int colon = host.indexOf(':');
        return colon < 0 ? host : host.substring(0, colon);
    }
}
