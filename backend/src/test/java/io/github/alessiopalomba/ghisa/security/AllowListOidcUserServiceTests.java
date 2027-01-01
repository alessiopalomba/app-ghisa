package io.github.alessiopalomba.ghisa.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.github.alessiopalomba.ghisa.model.account.AppUser;
import io.github.alessiopalomba.ghisa.model.account.UserRole;
import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

/** What Google says about the person, and what the list of invited people says about it (ADR 0021). */
class AllowListOidcUserServiceTests {

    private final AppUserService users = mock(AppUserService.class);

    private static OidcUser google(String email, boolean verified) {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("sub-123")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claim("email", email)
                .claim("email_verified", verified)
                .build();
        return new DefaultOidcUser(java.util.List.of(), token, "email");
    }

    private AllowListOidcUserService serviceFor(OidcUser person) {
        return new AllowListOidcUserService(request -> person, users);
    }

    @Test
    void anInvitedPersonGetsTheRoleOfTheirRow() {
        when(users.signIn("a@example.com", "sub-123", true))
                .thenReturn(
                        Optional.of(new AppUser(UUID.randomUUID(), "a@example.com", UserRole.ADMIN, Instant.now())));

        OidcUser loaded = serviceFor(google("a@example.com", true)).loadUser(mock(OidcUserRequest.class));

        assertThat(loaded.getAuthorities()).extracting("authority").containsExactly("ROLE_ADMIN");
        assertThat(loaded.getEmail()).isEqualTo("a@example.com");
        assertThat(loaded.getName()).as("the name attribute is the email").isEqualTo("a@example.com");
        assertThat(loaded.getSubject()).isEqualTo("sub-123");
    }

    @Test
    void anOrdinaryUserGetsTheUserRole() {
        when(users.signIn("b@example.com", "sub-123", true))
                .thenReturn(Optional.of(new AppUser(UUID.randomUUID(), "b@example.com", UserRole.USER, Instant.now())));

        assertThat(serviceFor(google("b@example.com", true))
                        .loadUser(mock(OidcUserRequest.class))
                        .getAuthorities())
                .extracting("authority")
                .containsExactly("ROLE_USER");
    }

    @Test
    void whoIsNotInvitedIsRefusedWithAnErrorThatSaysNothingElse() {
        when(users.signIn(anyString(), anyString(), anyBoolean())).thenReturn(Optional.empty());

        assertThatThrownBy(
                        () -> serviceFor(google("stranger@example.com", true)).loadUser(mock(OidcUserRequest.class)))
                .isInstanceOf(OAuth2AuthenticationException.class)
                .satisfies(e -> assertThat(
                                ((OAuth2AuthenticationException) e).getError().getErrorCode())
                        .isEqualTo("access_denied"))
                .satisfies(e -> assertThat(
                                ((OAuth2AuthenticationException) e).getError().getDescription())
                        .isNull());
    }

    @Test
    void anEmailGoogleHasNotVerifiedIsPassedOnAsUnverified() {
        when(users.signIn("a@example.com", "sub-123", false)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> serviceFor(google("a@example.com", false)).loadUser(mock(OidcUserRequest.class)))
                .isInstanceOf(OAuth2AuthenticationException.class);
        verify(users).signIn("a@example.com", "sub-123", false);
    }

    @Test
    void aMissingVerifiedClaimCountsAsNotVerified() {
        OidcIdToken token = OidcIdToken.withTokenValue("t")
                .subject("sub-9")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .claims(c -> c.putAll(Map.of("email", "a@example.com")))
                .build();
        when(users.signIn("a@example.com", "sub-9", false)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> serviceFor(new DefaultOidcUser(java.util.List.of(), token, "email"))
                        .loadUser(mock(OidcUserRequest.class)))
                .isInstanceOf(OAuth2AuthenticationException.class);
    }
}
