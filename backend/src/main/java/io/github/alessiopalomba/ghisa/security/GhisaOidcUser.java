package io.github.alessiopalomba.ghisa.security;

import java.util.Collection;
import java.util.UUID;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.OidcUserInfo;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;

/** The person who logged in with Google, with the id their data is stored under (ADR 0021). */
final class GhisaOidcUser extends DefaultOidcUser {

    private final UUID userId;

    GhisaOidcUser(
            Collection<? extends GrantedAuthority> authorities,
            OidcIdToken idToken,
            OidcUserInfo userInfo,
            String nameAttributeKey,
            UUID userId) {
        super(authorities, idToken, userInfo, nameAttributeKey);
        this.userId = userId;
    }

    UUID userId() {
        return userId;
    }
}
