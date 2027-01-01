package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;

/**
 * Whose data a call works on (ADR 0021, slice 2). In a request with the login on: the person who logged in, and nobody
 * else; a request without a known person is refused, never given someone else's data. Outside a request (the scheduled
 * sync) and with the login off (development on this machine): the single owner of the app, {@code ghisa.user-id}.
 */
@Component
public class CurrentUser {

    private final SecurityProperties security;
    private final GhisaProperties ghisa;

    public CurrentUser(SecurityProperties security, GhisaProperties ghisa) {
        this.security = security;
        this.ghisa = ghisa;
    }

    /** The fingerprint of the access key this request came with (ADR 0041); empty for a session. */
    public Optional<String> accessKeyHash() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getPrincipal() instanceof TokenUser token
                ? Optional.of(token.keyHash())
                : Optional.empty();
    }

    public UUID id() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof GhisaOidcUser user) {
            return user.userId();
        }
        if (authentication != null && authentication.getPrincipal() instanceof TokenUser token) {
            return token.userId();
        }
        if (security.login() && RequestContextHolder.getRequestAttributes() != null) {
            throw new AccessDeniedException("No logged-in user for this request");
        }
        return ghisa.userId();
    }
}
