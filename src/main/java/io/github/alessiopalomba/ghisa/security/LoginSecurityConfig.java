package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.oauth2.client.OAuth2LoginConfigurer;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.savedrequest.NullRequestCache;

/**
 * Login with Google (ADR 0021); who gets in is decided by {@code AppUserService}. Everything under {@code /api} needs a session, except the start
 * and the return of the Google login and the health check. No session answers 401 (the UI shows its own login page).
 * The session is a server-side cookie (HttpOnly, Secure, SameSite=Lax, see application.yaml); every POST and PUT must
 * carry the CSRF token the UI reads from the {@code XSRF-TOKEN} cookie.
 */
@Configuration
@EnableWebSecurity
@ConditionalOnWebApplication(
        type = ConditionalOnWebApplication.Type.SERVLET) // the scheduled sync runs with no web server
@ConditionalOnProperty(name = "ghisa.security.login", havingValue = "true", matchIfMissing = true)
class LoginSecurityConfig {

    /** A session with nobody logged in only holds the state of a login under way. */
    static final int ANONYMOUS_SESSION_SECONDS = 600;

    static final String LOGIN_START = "/api/auth";
    static final String LOGIN_RETURN = "/api/auth/callback/*";
    /**
     * Everything that calls Hevy (sync) or Claude (chat, advice, proposals). Phase archive and advance no longer call
     * Hevy but stay here: opening them to the other users is the owner's choice (ADR 0036).
     */
    static final String[] ADMIN_ONLY_POST = {
        "/api/sync",
        "/api/chat",
        "/api/interview/advice",
        "/api/coach/morning",
        "/api/coach/run",
        "/api/coach/today",
        "/api/coach/review",
        "/api/coach/debrief/*",
        "/api/injuries/*/advice",
        "/api/routine-proposals",
        "/api/program-proposals",
        "/api/plan-proposals",
        "/api/plans/*/phases/*/archive",
        "/api/plans/*/advance",
        "/api/plans/*/phases/*/postpone",
        "/api/plan-start/after/*"
    };

    @Bean
    ClientRegistrationRepository googleRegistration(
            @Value("${ghisa.security.google-client-id:}") String clientId,
            @Value("${ghisa.security.google-client-secret:}") String clientSecret,
            SecurityProperties security) {
        if (clientId.isBlank() || clientSecret.isBlank()) {
            throw new IllegalStateException(
                    "The login is on but GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not set. "
                            + "Set them (docs/accesso-dal-cellulare.md), or for development on this machine only set GHISA_LOGIN=false.");
        }
        ClientRegistration google = CommonOAuth2Provider.GOOGLE
                .getBuilder("google")
                .clientId(clientId)
                .clientSecret(clientSecret)
                .redirectUri(returnAddress(security.publicUrl()))
                .scope("openid", "email")
                // Someone on the wrong Google account (or just logged out) must be able to pick another one.
                .authorizationUri(CommonOAuth2Provider.GOOGLE
                                .getBuilder("google")
                                .clientId("-")
                                .build()
                                .getProviderDetails()
                                .getAuthorizationUri()
                        + "?prompt=select_account")
                .build();
        return new InMemoryClientRegistrationRepository(google);
    }

    /** Behind a proxy the app may not know its own public address: when it is configured, use that one. */
    static String returnAddress(String publicUrl) {
        String path = "/api/auth/callback/{registrationId}";
        String base = publicUrl == null ? "" : publicUrl.strip();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return (base.isEmpty() ? "{baseUrl}" : base) + path;
    }

    /** Anyone can start a login: what they leave behind must not live as long as a real session. */
    @Bean
    HttpSessionListener shortAnonymousSessions() {
        return new HttpSessionListener() {
            @Override
            public void sessionCreated(HttpSessionEvent event) {
                event.getSession().setMaxInactiveInterval(ANONYMOUS_SESSION_SECONDS);
            }
        };
    }

    /** Once logged in, the session gets the normal length back. */
    static AuthenticationSuccessHandler afterLogin(Duration sessionTimeout) {
        return (request, response, authentication) -> {
            request.getSession().setMaxInactiveInterval((int) sessionTimeout.toSeconds());
            response.sendRedirect("/");
        };
    }

    @Bean
    SecurityFilterChain loginChain(
            HttpSecurity http,
            AppUserService users,
            @Value("${server.servlet.session.timeout:14d}") Duration sessionTimeout)
            throws Exception {
        http.authorizeHttpRequests(requests -> requests.requestMatchers("/actuator/health", "/api/auth/**")
                        .permitAll()
                        // The Hevy key and Claude belong to the administrator (ADR 0021): the others cannot start them.
                        .requestMatchers(HttpMethod.POST, ADMIN_ONLY_POST)
                        .hasRole("ADMIN")
                        // Every method, HEAD included.
                        .requestMatchers("/api/sync")
                        .hasRole("ADMIN")
                        .anyRequest()
                        .authenticated())
                // An anonymous request must not open a session, or anyone could fill the memory. After the login: "/".
                .requestCache(cache -> cache.requestCache(new NullRequestCache()))
                .exceptionHandling(
                        errors -> errors.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .csrf(csrf -> csrf.csrfTokenRepository(
                                CookieCsrfTokenRepository
                                        .withHttpOnlyFalse()) // NOSONAR S3330: the page must read the token to send it
                        // back (double-submit cookie)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
                .addFilterAfter(new DeletedAccountFilter(users), SecurityContextHolderFilter.class)
                .oauth2Login(login -> configureGoogle(login, users, afterLogin(sessionTimeout)))
                .logout(logout -> logout.logoutUrl("/api/logout")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler())
                        .deleteCookies("JSESSIONID"));
        return http.build();
    }

    private static void configureGoogle(
            OAuth2LoginConfigurer<HttpSecurity> login, AppUserService users, AuthenticationSuccessHandler success) {
        login.authorizationEndpoint(endpoint -> endpoint.baseUri(LOGIN_START))
                .redirectionEndpoint(endpoint -> endpoint.baseUri(LOGIN_RETURN))
                .userInfoEndpoint(info -> info.oidcUserService(new AllowListOidcUserService(users)))
                .successHandler(success)
                .failureHandler((request, response, error) -> response.sendRedirect("/?accesso=negato"));
    }
}
