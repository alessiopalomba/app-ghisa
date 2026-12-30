package io.github.alessiopalomba.ghisa.config;

import java.time.ZoneId;
import java.util.Objects;
import java.util.UUID;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Settings of this application (not of Hevy).
 *
 * @param userId UUID of the single user whose data is stored (ADR 0008, D1); every table row carries it
 * @param zone   time zone the user lives in: weeks and days of the metrics are counted in it
 */
@ConfigurationProperties("ghisa")
public record GhisaProperties(
        UUID userId, @DefaultValue("Europe/Rome") ZoneId zone) {

    public GhisaProperties {
        Objects.requireNonNull(userId, "ghisa.user-id must be set");
        Objects.requireNonNull(zone, "ghisa.zone must be set");
    }
}
