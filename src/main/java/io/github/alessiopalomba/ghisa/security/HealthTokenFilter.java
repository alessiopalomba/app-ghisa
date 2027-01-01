package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.service.profile.HealthKeyService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** {@code Authorization: Bearer <key>} names the user. A wrong or missing key leaves the request anonymous. */
class HealthTokenFilter extends OncePerRequestFilter {

    private static final String PREFIX = "Bearer ";

    private final HealthKeyService keys;

    HealthTokenFilter(HealthKeyService keys) {
        this.keys = keys;
    }

    /** The key as sent, or null without an {@code Authorization: Bearer} header. */
    static String bearer(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        return header != null && header.startsWith(PREFIX)
                ? header.substring(PREFIX.length()).strip()
                : null;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String key = bearer(request);
        if (key != null) {
            keys.find(key).ifPresent(token -> {
                SecurityContext context = SecurityContextHolder.createEmptyContext();
                context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                        new TokenUser(token.userId(), token.tokenHash()), null, List.of()));
                SecurityContextHolder.setContext(context);
            });
        }
        chain.doFilter(request, response);
    }
}
