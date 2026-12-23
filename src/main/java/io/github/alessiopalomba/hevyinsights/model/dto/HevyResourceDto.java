package io.github.alessiopalomba.hevyinsights.model.dto;

import java.time.Instant;
import java.util.Objects;

/**
 * A routine, body measurement or exercise template as returned by Hevy.
 *
 * @param id        Hevy id (for a body measurement: its date, which is its key on Hevy)
 * @param updatedAt last update time reported by Hevy; {@code null} when Hevy does not give one
 * @param rawJson   the original JSON object, kept so callers can store it unchanged
 */
public record HevyResourceDto(String id, Instant updatedAt, String rawJson) {

    public HevyResourceDto {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(rawJson, "rawJson");
    }
}
