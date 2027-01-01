package io.github.alessiopalomba.ghisa.controller.account;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.model.dto.account.MeDto;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tells the UI who is logged in; without a session the security layer answers 401 before this runs (ADR 0021). */
@RestController
@RequestMapping("/api")
public class MeController {

    private final SecurityProperties security;

    public MeController(SecurityProperties security) {
        this.security = security;
    }

    @GetMapping("/me")
    public MeDto me(Authentication authentication) {
        if (!security.login()
                || !(authentication != null && authentication.getPrincipal() instanceof OidcUser person)) {
            return new MeDto(security.login(), null, null, null);
        }
        // Spring Security may add authorities of its own: only the ROLE_ ones say what the person is.
        String role = authentication.getAuthorities().stream()
                .map(a -> a.getAuthority())
                .filter(a -> a.startsWith("ROLE_"))
                .map(a -> a.substring("ROLE_".length()))
                .findFirst()
                .orElse("USER");
        return new MeDto(true, person.getEmail(), person.getFullName(), role);
    }
}
