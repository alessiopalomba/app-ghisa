package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.config.SecurityProperties;
import io.github.alessiopalomba.ghisa.service.HealthKeyService;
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
import org.springframework.security.web.savedrequest.NullRequestCache;

/**
 * The only door of the personal access key (ADR 0041): {@code /api/health-sync/**}, with no session and no cookie, so
 * no anti-forgery token is needed. Every other path stays in the usual chain, which does not know the key. With the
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
                // Nothing a browser sends on its own (no cookie) can authenticate here.
                .csrf(AbstractHttpConfigurer::disable) // NOSONAR S4502
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(cache -> cache.requestCache(new NullRequestCache()))
                .authorizeHttpRequests(requests -> requests.anyRequest().authenticated())
                .exceptionHandling(
                        errors -> errors.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .addFilterBefore(new HealthTokenFilter(keys), AuthorizationFilter.class);
        if (!security.login()) {
            http.addFilterBefore(new LocalOnlyGuardFilter(), HealthTokenFilter.class);
        }
        return http.build();
    }
}
