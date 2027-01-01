package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.model.account.AppUser;
import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

/**
 * After Google has said who the person is, lets in who may enter: anyone when sign-up is open, else the invited (ADR 0021). The refusal does not say which
 * rule failed, so it cannot be used to find out who has an account.
 */
public class AllowListOidcUserService implements OAuth2UserService<OidcUserRequest, OidcUser> {

    static final String DENIED = "access_denied";

    private final OAuth2UserService<OidcUserRequest, OidcUser> google;
    private final AppUserService users;

    public AllowListOidcUserService(AppUserService users) {
        this(new OidcUserService(), users);
    }

    AllowListOidcUserService(OAuth2UserService<OidcUserRequest, OidcUser> google, AppUserService users) {
        this.google = google;
        this.users = users;
    }

    @Override
    public OidcUser loadUser(OidcUserRequest request) throws OAuth2AuthenticationException {
        OidcUser person = google.loadUser(request);
        AppUser user = users.signIn(
                        person.getEmail(), person.getSubject(), Boolean.TRUE.equals(person.getEmailVerified()))
                .orElseThrow(() -> new OAuth2AuthenticationException(new OAuth2Error(DENIED)));
        return new GhisaOidcUser(
                List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name())),
                person.getIdToken(),
                person.getUserInfo(),
                "email",
                user.id());
    }
}
