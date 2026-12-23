package io.github.alessiopalomba.ghisa.security;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * No login: for development on this machine only ({@code GHISA_LOGIN=false}). Everything is open, so
 * {@link LocalOnlyGuardFilter} refuses whatever does not come straight from this machine (ADR 0021).
 */
@Configuration
@EnableWebSecurity
@ConditionalOnProperty(name = "ghisa.security.login", havingValue = "false")
class LocalOnlySecurityConfig {

    @Bean
    SecurityFilterChain localChain(HttpSecurity http) throws Exception {
        http.csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(requests -> requests.anyRequest().permitAll())
                .addFilterBefore(new LocalOnlyGuardFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    /** No users: stops Spring Boot from inventing a password and printing it in the log. */
    @Bean
    UserDetailsService noUsers() {
        return new InMemoryUserDetailsManager();
    }
}
