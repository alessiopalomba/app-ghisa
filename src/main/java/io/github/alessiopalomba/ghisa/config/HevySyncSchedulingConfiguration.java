package io.github.alessiopalomba.ghisa.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Turns on the scheduled Hevy sync (ADR 0008, E1 + E2). Off when {@code ghisa.sync.scheduled=false},
 * which the test run sets so that no test reaches Hevy.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(name = "ghisa.sync.scheduled", havingValue = "true", matchIfMissing = true)
public class HevySyncSchedulingConfiguration {
}
