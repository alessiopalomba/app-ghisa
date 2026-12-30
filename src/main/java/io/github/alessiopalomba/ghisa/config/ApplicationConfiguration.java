package io.github.alessiopalomba.ghisa.config;

import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Application-wide settings: the properties of this application and its clock (UTC, replaceable in tests).
 * Hevy-specific settings live in {@link HevyApiConfiguration}.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties({
    GhisaProperties.class,
    SecurityProperties.class,
    ClaudeProperties.class,
    WriteProperties.class,
    LimitProperties.class
})
public class ApplicationConfiguration {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
