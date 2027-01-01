package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.service.profile.HealthKeyService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.DefaultCsrfToken;
import org.springframework.security.web.savedrequest.NullRequestCache;

/**
 * The only door of the personal access key (ADR 0041): {@code /api/health-sync/**}, with no session, the key travels in
 * a header. Every other path stays in the usual chain, which does not know the key. With the
 * login off, a request through a proxy is still refused, as everywhere else.
 */
@Configuration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
class HealthSyncSecurityConfig {

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    SecurityFilterChain healthSyncChain(HttpSecurity http, HealthKeyService keys, SecurityProperties security)
            throws Exception {
        http.securityMatcher("/api/health-sync/**")
                // Skipped only with the key's header, which no browser adds on its own; any other write is refused.
                // No token is kept anywhere: a refusal must leave no cookie and no session behind.
                .csrf(csrf -> csrf.csrfTokenRepository(new NoStoredCsrfToken())
                        .ignoringRequestMatchers(request -> HealthTokenFilter.bearer(request) != null)) // NOSONAR S4502
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(cache -> cache.requestCache(new NullRequestCache()))
                .authorizeHttpRequests(requests -> requests.anyRequest().authenticated())
                // A refusal is always "no key": 401, also for the anti-forgery one.
                .exceptionHandling(
                        errors -> errors.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                                .accessDeniedHandler((request, response, denied) ->
                                        response.sendError(HttpStatus.UNAUTHORIZED.value())))
                .addFilterBefore(new HealthTokenFilter(keys), AuthorizationFilter.class);
        if (!security.login()) {
            http.addFilterBefore(new LocalOnlyGuardFilter(), HealthTokenFilter.class);
        }
        return http.build();
    }

    /** Nothing is stored, so nothing can match: on this chain only the key lets a write through. */
    private static final class NoStoredCsrfToken implements CsrfTokenRepository {

        @Override
        public CsrfToken generateToken(HttpServletRequest request) {
            return new DefaultCsrfToken(
                    "X-XSRF-TOKEN", "_csrf", UUID.randomUUID().toString());
        }

        @Override
        public void saveToken(CsrfToken token, HttpServletRequest request, HttpServletResponse response) {
            // On purpose: the XSRF-TOKEN cookie belongs to the web app's chain.
        }

        @Override
        public CsrfToken loadToken(HttpServletRequest request) {
            return null;
        }
    }
}
