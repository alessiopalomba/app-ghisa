package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.alessiopalomba.ghisa.config.GhisaProperties;
import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Whose data a call works on: the person who logged in, never someone else's (ADR 0021, slice 2). */
class CurrentUserTests {

    private static final UUID OWNER = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID PERSON = UUID.fromString("00000000-0000-0000-0000-0000000000bb");

    private static CurrentUser current(boolean login) {
        return new CurrentUser(
                new SecurityProperties(List.of("localhost"), login, "", "", true),
                new GhisaProperties(OWNER, ZoneId.of("Europe/Rome")));
    }

    private static void loggedInAs(UUID id) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("s")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", "a@example.com")
                .build();
        GhisaOidcUser user =
                new GhisaOidcUser(List.of(new SimpleGrantedAuthority("ROLE_USER")), token, null, "email", id);
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(user, "n", "ROLE_USER"));
    }

    private static void inARequest() {
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(new MockHttpServletRequest()));
    }

    @AfterEach
    void clean() {
        SecurityContextHolder.clearContext();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void aLoggedInPersonGetsTheirOwnId() {
        loggedInAs(PERSON);
        inARequest();

        assertThat(current(true).id()).isEqualTo(PERSON);
    }

    @Test
    void aRequestWithTheLoginOnAndNoKnownPersonIsRefusedNotGivenTheOwnersData() {
        inARequest();

        assertThatThrownBy(() -> current(true).id()).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void aPrincipalThatIsNotOurUserIsRefusedToo() {
        SecurityContextHolder.getContext()
                .setAuthentication(new TestingAuthenticationToken("someone", "n", "ROLE_USER"));
        inARequest();

        assertThatThrownBy(() -> current(true).id()).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void outsideARequestTheScheduledSyncWorksForTheOwner() {
        assertThat(current(true).id()).isEqualTo(OWNER);
    }

    @Test
    void withTheLoginOffItIsTheOwner() {
        inARequest();

        assertThat(current(false).id()).isEqualTo(OWNER);
    }
}
