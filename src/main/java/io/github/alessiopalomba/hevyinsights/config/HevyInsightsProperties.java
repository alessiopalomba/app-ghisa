package io.github.alessiopalomba.hevyinsights.config;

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
@ConfigurationProperties("hevy-insights")
public record HevyInsightsProperties(UUID userId, @DefaultValue("Europe/Rome") ZoneId zone) {

    public HevyInsightsProperties {
        Objects.requireNonNull(userId, "hevy-insights.user-id must be set");
        Objects.requireNonNull(zone, "hevy-insights.zone must be set");
    }
}