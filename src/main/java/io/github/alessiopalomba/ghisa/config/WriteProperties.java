package io.github.alessiopalomba.ghisa.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Whether this run may change data on Hevy (ADR 0015, 0018).
 *
 * @param enabled off by default: only the user turns it on, locally; the scheduled sync never does
 */
@ConfigurationProperties("ghisa.write")
public record WriteProperties(@DefaultValue("false") boolean enabled) {
}
